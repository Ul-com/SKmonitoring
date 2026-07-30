import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class NodeAccessEntryDto {
  @ApiProperty()
  @IsString()
  nodeId: string;

  @ApiProperty()
  @IsBoolean()
  canView: boolean;

  @ApiProperty()
  @IsBoolean()
  canControl: boolean;
}

export class SetNodeAccessDto {
  @ApiProperty({ type: [NodeAccessEntryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NodeAccessEntryDto)
  entries: NodeAccessEntryDto[];
}
