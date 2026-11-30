import { Module } from '@nestjs/common';
import { StoreConfigProvider, STORE_CONFIG } from './config/app-config.provider';
import {
  FeeCalculatorProvider,
  FEE_CALCULATOR,
} from './config/fee-calculator.provider';
import { RequestIdService } from './request-id/request-id.service';
import { SlugService } from './slug/slug.service';

@Module({
  providers: [
    SlugService,
    StoreConfigProvider,
    FeeCalculatorProvider,
    RequestIdService,
  ],
  exports: [SlugService, STORE_CONFIG, FEE_CALCULATOR, RequestIdService],
})
export class SharedModule {}
