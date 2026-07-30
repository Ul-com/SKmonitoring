import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';

export class SetDevicePositionDto {
  @ApiProperty({ minimum: 0, maximum: 1, description: 'Нормализованная координата X (0..1 от ширины схемы)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  x: number;

  @ApiProperty({ minimum: 0, maximum: 1, description: 'Нормализованная координата Y (0..1 от высоты схемы)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  y: number;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  rotation?: number;
}
