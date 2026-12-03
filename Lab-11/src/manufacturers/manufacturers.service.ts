import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ManufacturerEntity } from './entities/manufacturer.entity.js';

@Injectable()
export class ManufacturersService {
  constructor(
    @InjectRepository(ManufacturerEntity)
    private readonly repo: Repository<ManufacturerEntity>,
  ) {}

  findAll(): Promise<ManufacturerEntity[]> {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  create(dto: { name: string; country: string }): Promise<ManufacturerEntity> {
    return this.repo.save(this.repo.create(dto));
  }
}
