import { Body, Controller, Get, Post } from '@nestjs/common';
import { ManufacturersService } from './manufacturers.service.js';

@Controller('manufacturers')
export class ManufacturersController {
  constructor(private readonly manufacturersService: ManufacturersService) {}

  @Get()
  findAll() {
    return this.manufacturersService.findAll();
  }

  @Post()
  create(@Body() dto: { name: string; country: string }) {
    return this.manufacturersService.create(dto);
  }
}
