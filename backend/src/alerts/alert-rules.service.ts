import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';

@Injectable()
export class AlertRulesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filter: { deviceTypeId?: string; deviceId?: string }) {
    return this.prisma.alertRule.findMany({
      where: {
        deviceTypeId: filter.deviceTypeId,
        deviceId: filter.deviceId,
      },
      orderBy: { metricKey: 'asc' },
    });
  }

  /** Правила, применимые к устройству: собственные переопределения + дефолты его типа. */
  async findForDevice(deviceId: string) {
    const device = await this.prisma.device.findUnique({ where: { id: deviceId } });
    if (!device) {
      throw new NotFoundException('Устройство не найдено');
    }

    const [ownRules, defaultRules] = await Promise.all([
      this.prisma.alertRule.findMany({ where: { deviceId }, orderBy: { metricKey: 'asc' } }),
      this.prisma.alertRule.findMany({ where: { deviceTypeId: device.deviceTypeId }, orderBy: { metricKey: 'asc' } }),
    ]);

    return { ownRules, defaultRules };
  }

  async findOne(id: string) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!rule) {
      throw new NotFoundException('Правило не найдено');
    }
    return rule;
  }

  create(dto: CreateAlertRuleDto) {
    const hasDeviceType = Boolean(dto.deviceTypeId);
    const hasDevice = Boolean(dto.deviceId);
    if (hasDeviceType === hasDevice) {
      throw new BadRequestException('Укажите либо deviceTypeId (дефолт для типа), либо deviceId (переопределение), но не оба сразу');
    }

    return this.prisma.alertRule.create({
      data: {
        deviceTypeId: dto.deviceTypeId,
        deviceId: dto.deviceId,
        metricKey: dto.metricKey,
        operator: dto.operator,
        threshold: dto.threshold,
        severity: dto.severity,
        message: dto.message,
      },
    });
  }

  async update(id: string, dto: UpdateAlertRuleDto) {
    await this.findOne(id);
    return this.prisma.alertRule.update({
      where: { id },
      data: {
        metricKey: dto.metricKey,
        operator: dto.operator,
        threshold: dto.threshold,
        severity: dto.severity,
        message: dto.message,
        isEnabled: dto.isEnabled,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.alertRule.delete({ where: { id } });
  }
}
