import { randomBytes, createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';
import type {
  ConnectionTestResult,
  Driver,
  DeviceCommand,
  DeviceConnectionConfig,
  DeviceStateSnapshot,
} from '../types/driver.interface';

interface OnvifConnection extends DeviceConnectionConfig {
  host: string;
  port?: number;
  login?: string;
  password?: string;
}

const DEVICE_WSDL = 'http://www.onvif.org/ver10/device/wsdl';
const WSSE_NS = 'http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd';
const WSU_NS = 'http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd';

const xmlParser = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true });

/**
 * ONVIF-драйвер для IP-камер: SOAP-запросы к Device Service c WS-Security
 * (UsernameToken + PasswordDigest, см. ONVIF Core Specification / WS-Security
 * Username Token Profile 1.0). PasswordDigest = Base64(SHA1(Nonce + Created + Password)),
 * где Nonce берётся в "сыром" (не base64) виде, а в запрос кладётся его base64-представление.
 */
@Injectable()
export class OnvifDriver implements Driver {
  readonly key = 'onvif';

  readonly configSchema = {
    type: 'object',
    required: ['host'],
    properties: {
      host: { type: 'string', title: 'IP-адрес или хост камеры' },
      port: { type: 'number', title: 'Порт (обычно 80)', default: 80 },
      login: { type: 'string', title: 'Логин ONVIF' },
      password: { type: 'string', title: 'Пароль ONVIF', format: 'password' },
    },
  };

  private readonly logger = new Logger(OnvifDriver.name);

  private buildSecurityHeader(username: string, password: string): string {
    const nonceBytes = randomBytes(16);
    const created = new Date().toISOString();
    const digest = createHash('sha1')
      .update(Buffer.concat([nonceBytes, Buffer.from(created, 'utf8'), Buffer.from(password, 'utf8')]))
      .digest('base64');

    return `<wsse:Security xmlns:wsse="${WSSE_NS}" xmlns:wsu="${WSU_NS}">
      <wsse:UsernameToken>
        <wsse:Username>${username}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">${digest}</wsse:Password>
        <wsse:Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">${nonceBytes.toString('base64')}</wsse:Nonce>
        <wsu:Created>${created}</wsu:Created>
      </wsse:UsernameToken>
    </wsse:Security>`;
  }

  private buildEnvelope(bodyXml: string, securityXml?: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<soap-env:Envelope xmlns:soap-env="http://www.w3.org/2003/05/soap-envelope">
  <soap-env:Header>${securityXml ?? ''}</soap-env:Header>
  <soap-env:Body>${bodyXml}</soap-env:Body>
</soap-env:Envelope>`;
  }

  private async call(connection: OnvifConnection, action: string, bodyXml: string): Promise<Record<string, unknown>> {
    const port = connection.port ?? 80;
    const url = `http://${connection.host}:${port}/onvif/device_service`;
    const security = connection.login ? this.buildSecurityHeader(connection.login, connection.password ?? '') : undefined;
    const envelope = this.buildEnvelope(bodyXml, security);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/soap+xml; charset=utf-8', SOAPAction: action },
      body: envelope,
      signal: AbortSignal.timeout(8000),
    });

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`ONVIF HTTP ${response.status}: ${text.slice(0, 300)}`);
    }

    const parsed = xmlParser.parse(text);
    const body = parsed?.Envelope?.Body;
    if (body?.Fault) {
      throw new Error(`ONVIF Fault: ${JSON.stringify(body.Fault).slice(0, 300)}`);
    }
    return body ?? {};
  }

  private async getDeviceInformation(connection: OnvifConnection) {
    const body = await this.call(
      connection,
      `${DEVICE_WSDL}/GetDeviceInformation`,
      `<tds:GetDeviceInformation xmlns:tds="${DEVICE_WSDL}"/>`,
    );
    return (body?.GetDeviceInformationResponse ?? {}) as Record<string, unknown>;
  }

  async testConnection(connection: OnvifConnection): Promise<ConnectionTestResult> {
    try {
      const info = await this.getDeviceInformation(connection);
      return {
        success: true,
        message: 'Устройство найдено',
        detected: {
          manufacturer: info.Manufacturer,
          model: info.Model,
          firmwareVersion: info.FirmwareVersion,
        },
      };
    } catch (error) {
      this.logger.warn(`ONVIF testConnection(${connection.host}) failed: ${(error as Error).message}`);
      return { success: false, message: 'Не удалось подключиться к камере по ONVIF' };
    }
  }

  async readState(connection: OnvifConnection): Promise<DeviceStateSnapshot> {
    const info = await this.getDeviceInformation(connection);
    return {
      manufacturer: (info.Manufacturer as string) ?? null,
      model: (info.Model as string) ?? null,
      firmwareVersion: (info.FirmwareVersion as string) ?? null,
      serialNumber: (info.SerialNumber as string) ?? null,
    };
  }

  async executeCommand(connection: OnvifConnection, command: DeviceCommand): Promise<void> {
    if (command.command === 'reboot') {
      await this.call(connection, `${DEVICE_WSDL}/SystemReboot`, `<tds:SystemReboot xmlns:tds="${DEVICE_WSDL}"/>`);
      return;
    }
    // TODO: PTZ-команды и снимок кадра требуют Media/PTZ-сервисов ONVIF (отдельные
    // XAddr, которые нужно получить через GetCapabilities) — не реализовано в этой версии.
    throw new Error(`ONVIF: команда "${command.command}" пока не реализована`);
  }
}
