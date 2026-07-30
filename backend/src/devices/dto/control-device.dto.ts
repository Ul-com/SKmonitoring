import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class ControlDeviceDto {
  @ApiProperty({ example: 'set_temperature' })
  @IsString()
  command: string;

  @ApiProperty({ type: 'object', additionalProperties: true, required: false })
  @IsOptional()
  @IsObject()
  params?: Record<string, unknown>;
}
