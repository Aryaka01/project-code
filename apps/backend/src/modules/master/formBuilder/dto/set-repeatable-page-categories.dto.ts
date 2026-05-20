import { ArrayMinSize, IsArray, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class SetRepeatablePageCategoriesDto {
    @IsArray()
    @ArrayMinSize(1)
    @Type(() => Number)
    categoryIds: number[];
}
