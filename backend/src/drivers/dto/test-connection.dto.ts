import { ApiProperty } from '@nestjs/swagger';
import { IsObject } from 'class-validator';

export class TestConnectionDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  connection: Record<string, unknown>;
}
