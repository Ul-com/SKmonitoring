import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CreateNodeDto } from './dto/create-node.dto';
import { SetDevicePositionDto } from './dto/set-device-position.dto';
import { UpdateNodeDto } from './dto/update-node.dto';
import { NodesService } from './nodes.service';

const MAX_LAYOUT_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_LAYOUT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

@ApiTags('nodes')
@Controller('nodes')
export class NodesController {
  constructor(private readonly nodesService: NodesService) {}

  @Get()
  @Permissions('nodes.view')
  findAll() {
    return this.nodesService.findAll();
  }

  @Get(':id')
  @Permissions('nodes.view')
  findOne(@Param('id') id: string) {
    return this.nodesService.findOne(id);
  }

  @Post()
  @Permissions('nodes.manage')
  create(@Body() dto: CreateNodeDto) {
    return this.nodesService.create(dto);
  }

  @Patch(':id')
  @Permissions('nodes.manage')
  update(@Param('id') id: string, @Body() dto: UpdateNodeDto) {
    return this.nodesService.update(id, dto);
  }

  @Delete(':id')
  @Permissions('nodes.manage')
  remove(@Param('id') id: string) {
    return this.nodesService.remove(id);
  }

  @Post(':id/layout')
  @Permissions('nodes.manage')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(), // файл держим в памяти и пишем на диск в NodesService
      limits: { fileSize: MAX_LAYOUT_SIZE_BYTES },
      fileFilter: (_req, file, callback) => {
        if (!ALLOWED_LAYOUT_MIME_TYPES.includes(file.mimetype)) {
          callback(new BadRequestException('Допустимы только изображения PNG/JPEG/WebP/SVG'), false);
          return;
        }
        callback(null, true);
      },
    }),
  )
  uploadLayout(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('width', ParseIntPipe) width: number,
    @Body('height', ParseIntPipe) height: number,
  ) {
    if (!file) {
      throw new BadRequestException('Файл схемы не передан');
    }
    return this.nodesService.uploadLayout(id, file, width, height);
  }

  @Patch(':id/layout/positions/:deviceId')
  @Permissions('nodes.manage')
  setDevicePosition(
    @Param('id') id: string,
    @Param('deviceId') deviceId: string,
    @Body() dto: SetDevicePositionDto,
  ) {
    return this.nodesService.setDevicePosition(id, deviceId, dto.x, dto.y, dto.rotation ?? 0);
  }

  @Delete(':id/layout/positions/:deviceId')
  @Permissions('nodes.manage')
  removeDevicePosition(@Param('id') id: string, @Param('deviceId') deviceId: string) {
    return this.nodesService.removeDevicePosition(id, deviceId);
  }
}
