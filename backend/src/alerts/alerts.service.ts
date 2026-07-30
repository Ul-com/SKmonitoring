import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AlertOperator, AlertSeverity, AlertStatus, NodeStatus, type AlertRule } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

interface EvaluatedDevice {
  id: string;
  nodeId: string;
  deviceTypeId: string;
}

function compare(value: number, operator: AlertOperator, threshold: number): boolean {
  switch (operator) {
    case AlertOperator.GT:
      return value > threshold;
    case AlertOperator.GTE:
      return value >= threshold;
    case AlertOperator.LT:
      return value < threshold;
    case AlertOperator.LTE:
      return value <= threshold;
    case AlertOperator.EQ:
      return value === threshold;
    case AlertOperator.NEQ:
      return value !== threshold;
  }
}

function ruleKey(rule: Pick<AlertRule, 'metricKey' | 'operator' | 'threshold'>): string {
  return `${rule.metricKey}.${rule.operator.toLowerCase()}.${rule.threshold}`;
}

function renderMessage(template: string, value: number, threshold: number): string {
  return template.replace('{value}', String(value)).replace('{threshold}', String(threshold));
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  findAll(filter: { nodeId?: string; status?: AlertStatus }) {
    return this.prisma.alert.findMany({
      where: { nodeId: filter.nodeId, status: filter.status },
      orderBy: { triggeredAt: 'desc' },
      include: { device: { select: { id: true, name: true } } },
    });
  }

  async findOne(id: string) {
    const alert = await this.prisma.alert.findUnique({ where: { id } });
    if (!alert) {
      throw new NotFoundException('Авария не найдена');
    }
    return alert;
  }

  async acknowledge(id: string, userId: string) {
    const existing = await this.findOne(id);
    const alert = await this.prisma.alert.update({
      where: { id },
      data: { status: AlertStatus.ACKNOWLEDGED, acknowledgedAt: new Date(), acknowledgedById: userId },
    });
    await this.updateNodeStatus(existing.nodeId);
    return alert;
  }

  async resolve(id: string, userId: string) {
    const existing = await this.findOne(id);
    const alert = await this.prisma.alert.update({
      where: { id },
      data: { status: AlertStatus.RESOLVED, resolvedAt: new Date(), resolvedById: userId },
    });
    await this.updateNodeStatus(existing.nodeId);
    return alert;
  }

  /** Статус узла отражает самую тяжёлую из его открытых (ACTIVE/ACKNOWLEDGED) аварий. */
  private async updateNodeStatus(nodeId: string) {
    const openAlerts = await this.prisma.alert.findMany({
      where: { nodeId, status: { in: [AlertStatus.ACTIVE, AlertStatus.ACKNOWLEDGED] } },
      select: { severity: true },
    });

    const status = openAlerts.some((a) => a.severity === AlertSeverity.CRITICAL)
      ? NodeStatus.ALARM
      : openAlerts.some((a) => a.severity === AlertSeverity.WARNING)
        ? NodeStatus.WARNING
        : NodeStatus.ONLINE;

    await this.prisma.node.update({ where: { id: nodeId }, data: { status } });
  }

  /**
   * Сверяет свежий снимок состояния устройства с применимыми порогами (AlertRule)
   * и заводит/закрывает аварии. Собственные правила устройства полностью
   * перекрывают дефолт его типа для той же метрики (override, не суммирование).
   */
  async evaluate(device: EvaluatedDevice, state: Record<string, unknown>) {
    const numericEntries = Object.entries(state).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    );
    if (numericEntries.length === 0) {
      return;
    }
    const metricKeys = numericEntries.map(([key]) => key);
    const valueByMetric = new Map(numericEntries);

    const ownRules = await this.prisma.alertRule.findMany({
      where: { deviceId: device.id, metricKey: { in: metricKeys }, isEnabled: true },
    });
    const overriddenMetricKeys = new Set(ownRules.map((r) => r.metricKey));
    const remainingMetricKeys = metricKeys.filter((key) => !overriddenMetricKeys.has(key));

    const typeRules = remainingMetricKeys.length
      ? await this.prisma.alertRule.findMany({
          where: { deviceTypeId: device.deviceTypeId, metricKey: { in: remainingMetricKeys }, isEnabled: true },
        })
      : [];

    const applicableRules = [...ownRules, ...typeRules];
    if (applicableRules.length === 0) {
      return;
    }

    let statusMayHaveChanged = false;

    for (const rule of applicableRules) {
      const value = valueByMetric.get(rule.metricKey);
      if (value === undefined) continue;

      const breach = compare(value, rule.operator, rule.threshold);
      const key = ruleKey(rule);
      const existingActive = await this.prisma.alert.findFirst({
        where: { deviceId: device.id, key, status: AlertStatus.ACTIVE },
      });

      if (breach && !existingActive) {
        const alert = await this.prisma.alert.create({
          data: {
            nodeId: device.nodeId,
            deviceId: device.id,
            severity: rule.severity,
            key,
            message: renderMessage(rule.message, value, rule.threshold),
            metadata: { value, threshold: rule.threshold, operator: rule.operator, metricKey: rule.metricKey },
          },
        });
        this.logger.warn(`Авария: ${alert.message} (устройство ${device.id})`);
        this.events.emit('alert.triggered', { nodeId: device.nodeId, deviceId: device.id, alert });
        statusMayHaveChanged = true;
      } else if (!breach && existingActive) {
        const alert = await this.prisma.alert.update({
          where: { id: existingActive.id },
          data: { status: AlertStatus.RESOLVED, resolvedAt: new Date() },
        });
        this.events.emit('alert.resolved', { nodeId: device.nodeId, deviceId: device.id, alert });
        statusMayHaveChanged = true;
      }
    }

    if (statusMayHaveChanged) {
      await this.updateNodeStatus(device.nodeId);
    }
  }
}
