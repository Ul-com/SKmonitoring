import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

const ROLE_INCLUDE = { permissions: { include: { permission: true } } } as const;

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.role.findMany({ include: ROLE_INCLUDE, orderBy: { name: 'asc' } });
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, include: ROLE_INCLUDE });
    if (!role) {
      throw new NotFoundException('Роль не найдена');
    }
    return role;
  }

  private async resolvePermissionIds(keys: string[] | undefined) {
    if (!keys || keys.length === 0) {
      return [];
    }
    const permissions = await this.prisma.permission.findMany({ where: { key: { in: keys } } });
    if (permissions.length !== keys.length) {
      throw new BadRequestException('Указаны несуществующие ключи прав');
    }
    return permissions.map((p) => p.id);
  }

  async create(dto: CreateRoleDto) {
    const existing = await this.prisma.role.findUnique({ where: { name: dto.name } });
    if (existing) {
      throw new ConflictException('Роль с таким именем уже существует');
    }

    const permissionIds = await this.resolvePermissionIds(dto.permissionKeys);

    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: { create: permissionIds.map((permissionId) => ({ permissionId })) },
      },
      include: ROLE_INCLUDE,
    });
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.findOne(id);
    if (role.isSystem && (dto.name || dto.permissionKeys)) {
      throw new BadRequestException('Системную роль нельзя переименовывать или менять её состав прав');
    }

    const permissionIds = dto.permissionKeys ? await this.resolvePermissionIds(dto.permissionKeys) : undefined;

    return this.prisma.role.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        ...(permissionIds
          ? { permissions: { deleteMany: {}, create: permissionIds.map((permissionId) => ({ permissionId })) } }
          : {}),
      },
      include: ROLE_INCLUDE,
    });
  }

  async remove(id: string) {
    const role = await this.findOne(id);
    if (role.isSystem) {
      throw new BadRequestException('Системную роль нельзя удалить');
    }
    await this.prisma.role.delete({ where: { id } });
  }
}
