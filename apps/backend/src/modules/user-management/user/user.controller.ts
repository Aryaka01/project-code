import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  Query,
  Headers,
  UnauthorizedException
} from '@nestjs/common';

import {CreateUserDto, UpdateUserDto } from './dto';
import {UserService } from './user.service';
import { Resource } from '../../../common/resource.decorator';
import { Public } from '../../../common/public.decorator';

@Controller('users')
@Resource('MASTER_ROLES')
export class UserController{
    constructor(private readonly userService : UserService){}

    // EXTERNAL API - CREATE DEPARTMENT USER
    @Public()
    @Post('create-department-user')
    async createExternalDepartmentUser(
      @Headers('x-api-key') apiKey: string,
      @Body() dto: CreateUserDto
    ) {
      // API Key validation
      const validApiKey = process.env.EXTERNAL_API_KEY || 'default_secret_key';
      if (!apiKey || apiKey !== validApiKey) {
        throw new UnauthorizedException('Invalid or missing API Key');
      }

      // Force user type to DEPARTMENT for security
      dto.user_type = 'DEPARTMENT';

      return this.userService.create(dto);
    }

    // CREATE
    @Post()
    create(@Body() dto : CreateUserDto){
        return this.userService.create(dto);
    }

    // GET ALL
    @Get()
    findAll(@Query() query: any){
        return this.userService.findAll(query);
    }

    // GET ONE
    @Get(':id')
    findOne(@Param('id',ParseIntPipe) id : number){
        return this.userService.findOne(id);
    }

    // UPDATE
    @Patch(':id')
    update(@Param('id',ParseIntPipe) id : number , @Body() dto :UpdateUserDto){
        return this.userService.update(id, dto);
    }

    // DELETE
    @Delete(':id')
    remove(@Param('id',ParseIntPipe) id : number){
        return this.userService.remove(id);
    }

}