import {
  IsOptional,
  IsString,
  IsEnum,
  IsInt,
  IsNumber,
  IsArray,
  Min,
  Max,
  IsUUID,
  IsBoolean,
  Matches,
} from 'class-validator';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { UnitStatus } from '@prisma/client';

export class CreateUnitDto {
  @ApiProperty()
  @IsUUID()
  projectId: string;

  @ApiProperty()
  @IsString()
  @Matches(/^[0-9]+$/, {
    message: 'Unit number can only contain numbers',
  })
  unitNumber: string;

  @ApiProperty()
  @IsString()
  @Matches(/^[a-zA-Z0-9 ]+$/, {
    message: 'Unit type can only contain letters, numbers and spaces',
  })
  unitType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  floor?: number;

  @ApiProperty()
  @IsNumber()
  @Min(0.1)
  size: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  bedrooms: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  bathrooms: number;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  price: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  launchPrice?: number;

  @ApiPropertyOptional({ enum: UnitStatus })
  @IsOptional()
  @IsEnum(UnitStatus)
  status?: UnitStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  floorPlanUrl?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  features?: any;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  xPosition?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  yPosition?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  shortlistCount?: number;
}

export class UpdateUnitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string; // Allow changing project when updating unit

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]+$/, {
    message: 'Unit number can only contain numbers',
  })
  unitNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[a-zA-Z0-9 ]+$/, {
    message: 'Unit type can only contain letters, numbers and spaces',
  })
  unitType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  floor?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  size?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  launchPrice?: number;

  @ApiPropertyOptional({ enum: UnitStatus })
  @IsOptional()
  @IsEnum(UnitStatus)
  status?: UnitStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  floorPlanUrl?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  features?: any;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  xPosition?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  yPosition?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  shortlistCount?: number;
}

export class ListUnitsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ enum: UnitStatus })
  @IsOptional()
  @IsEnum(UnitStatus)
  status?: UnitStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unitType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  maxPrice?: number;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description: 'Include deleted records',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  includeDeleted?: boolean = false;
}
