import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/database/prisma.service';
import { CreateNodeDto } from './dto/create-node.dto';
import { UpdateNodeDto } from './dto/update-node.dto';

const LAYOUTS_SUBDIR = 'layouts';

@Injectable()
export class NodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  findAll() {
    return this.prisma.node.findMany({
      include: { _count: { select: { devices: true, alerts: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const node = await this.prisma.node.findUnique({
      where: { id },
      include: {
        devices: { include: { deviceType: true, driver: true } },
        layout: { include: { positions: true } },
      },
    });
    if (!node) {
      throw new NotFoundException('Узел не найден');
    }
    return node;
  }

  async create(dto: CreateNodeDto) {
    const existing = await this.prisma.node.findUnique({ where: { code: dto.code } });
    if (existing) {
      throw new ConflictException('Узел с таким кодом уже существует');
    }
    return this.prisma.node.create({ data: dto });
  }

  async update(id: string, dto: UpdateNodeDto) {
    await this.findOne(id);
    return this.prisma.node.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.node.delete({ where: { id } });
  }

  /** Загрузка/замена плана помещения узла ("Загрузить схему помещения" в конфигураторе). */
  async uploadLayout(nodeId: string, file: Express.Multer.File, width: number, height: number) {
    await this.findOne(nodeId);

    if (!width || !height || width <= 0 || height <= 0) {
      throw new BadRequestException('Не удалось определить размеры изображения схемы');
    }

    const uploadsDir = this.config.get<string>('uploadsDir') ?? './uploads';
    const layoutsDir = join(uploadsDir, LAYOUTS_SUBDIR);
    await mkdir(layoutsDir, { recursive: true });

    const filename = `${randomUUID()}${extname(file.originalname) || '.png'}`;
    await writeFile(join(layoutsDir, filename), file.buffer);
    const imageUrl = `/uploads/${LAYOUTS_SUBDIR}/${filename}`;

    return this.prisma.layout.upsert({
      where: { nodeId },
      update: { imageUrl, width, height },
      create: { nodeId, imageUrl, width, height },
      include: { positions: true },
    });
  }

  /**
   * Разместить/переместить устройство на схеме помещения. x/y — нормализованные
   * координаты (0..1 от ширины/высоты изображения), чтобы позиция не зависела
   * от масштаба отображения на разных экранах.
   */
  async setDevicePosition(nodeId: string, deviceId: string, x: number, y: number, rotation: number) {
    const node = await this.findOne(nodeId);
    if (!node.layout) {
      throw new BadRequestException('Сначала загрузите схему помещения для этого узла');
    }
    const device = node.devices.find((d) => d.id === deviceId);
    if (!device) {
      throw new NotFoundException('Устройство не принадлежит этому узлу');
    }

    return this.prisma.layoutDevicePosition.upsert({
      where: { deviceId },
      update: { x, y, rotation },
      create: { layoutId: node.layout.id, deviceId, x, y, rotation },
    });
  }

  async removeDevicePosition(nodeId: string, deviceId: string) {
    const node = await this.findOne(nodeId);
    const device = node.devices.find((d) => d.id === deviceId);
    if (!device) {
      throw new NotFoundException('Устройство не принадлежит этому узлу');
    }
    await this.prisma.layoutDevicePosition.deleteMany({ where: { deviceId } });
  }
}
