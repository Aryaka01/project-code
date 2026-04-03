import {
  Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe,
} from '@nestjs/common';
import { MasterColumnService } from './master-column.service';
import { CreateMasterColumnDto } from './dto/create-master-column.dto';
import { UpdateMasterColumnDto } from './dto/update-master-column.dto';

@Controller('master/columns')
export class MasterColumnController {
  constructor(private readonly service: MasterColumnService) {}

  @Post()
  create(@Body() dto: CreateMasterColumnDto) {
    return this.service.create(dto);
  }

  @Get('by-master/:masterId')
  findByMaster(@Param('masterId', ParseIntPipe) masterId: number) {
    return this.service.findByMaster(masterId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMasterColumnDto) {
    return this.service.update(id, dto);
  }

  @Patch('reorder/:masterId')
  reorder(
    @Param('masterId', ParseIntPipe) masterId: number,
    @Body('orderedIds') orderedIds: number[],
  ) {
    return this.service.reorder(masterId, orderedIds);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
