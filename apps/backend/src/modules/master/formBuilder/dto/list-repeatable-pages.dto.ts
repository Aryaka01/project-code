import { IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class ListRepeatablePagesQueryDto {
    @IsString()
    serviceId: string;

    @Type(() => Number)
    @IsInt()
    formTypeId: number;

    @Type(() => Number)
    @IsInt()
    pageId: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    triggerBuilderFieldId?: number;
}
