import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';

export class CreateDeviceDto {
  @ApiProperty()
  @IsString()
  nodeId: string;

  @ApiProperty()
  @IsString()
  deviceTypeId: string;

  @ApiProperty()
  @IsString()
  driverId: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ type: 'object', additionalProperties: true, description: 'Параметры подключения по configSchema драйвера' })
  @IsObject()
  connection: Record<string, unknown>;
}
