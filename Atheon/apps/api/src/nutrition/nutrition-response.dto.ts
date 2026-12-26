import { ApiProperty } from '@nestjs/swagger';
import { MealType } from '../generated/prisma/enums.js';

export class NutrientTotalsDto {
  @ApiProperty() calories!: number;
  @ApiProperty() proteinGrams!: number;
  @ApiProperty() carbsGrams!: number;
  @ApiProperty() fatGrams!: number;
  @ApiProperty() fiberGrams!: number;
}

export class FoodResultDto extends NutrientTotalsDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: 'Portion represented by the nutrient values.' })
  quantityUnit!: string;
  @ApiProperty({ example: true }) estimated!: boolean;
}

const nullableNumber = () => ApiProperty({ type: Number, nullable: true });

export class MealResultDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: MealType }) mealType!: MealType;
  @ApiProperty({ format: 'date-time', type: String }) consumedAt!: Date;
  @nullableNumber() quantity!: number | null;
  @ApiProperty({ type: String, nullable: true }) quantityUnit!: string | null;
  @nullableNumber() calories!: number | null;
  @nullableNumber() proteinGrams!: number | null;
  @nullableNumber() carbsGrams!: number | null;
  @nullableNumber() fatGrams!: number | null;
  @nullableNumber() fiberGrams!: number | null;
}

export class NutrientTargetsDto {
  @nullableNumber() calorieTarget!: number | null;
  @nullableNumber() proteinTarget!: number | null;
  @nullableNumber() carbTarget!: number | null;
  @nullableNumber() fatTarget!: number | null;
}

export class DailyResultDto {
  @ApiProperty({ format: 'date' }) date!: string;
  @ApiProperty({ type: NutrientTotalsDto }) totals!: NutrientTotalsDto;
  @ApiProperty({ type: NutrientTargetsDto, nullable: true })
  targets!: NutrientTargetsDto | null;
}
