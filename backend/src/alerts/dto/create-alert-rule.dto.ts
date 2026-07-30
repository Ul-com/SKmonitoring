import { ApiProperty } from '@nestjs/swagger';
import { AlertOperator, AlertSeverity } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateAlertRuleDto {
  @ApiProperty({ required: false, description: 'Задать вместо deviceId — правило-дефолт для всего типа устройства' })
  @IsOptional()
  @IsString()
  deviceTypeId?: string;

  @ApiProperty({ required: false, description: 'Задать вместо deviceTypeId — переопределение для конкретного устройства' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({ example: 'temperature' })
  @IsString()
  @MinLength(1)
  metricKey: string;

  @ApiProperty({ enum: AlertOperator })
  @IsEnum(AlertOperator)
  operator: AlertOperator;

  @ApiProperty()
  @IsNumber()
  threshold: number;

  @ApiProperty({ enum: AlertSeverity, required: false })
  @IsOptional()
  @IsEnum(AlertSeverity)
  severity?: AlertSeverity;

  @ApiProperty({ example: 'Температура {value}°C превышает порог {threshold}°C' })
  @IsString()
  @MinLength(1)
  message: string;
}
