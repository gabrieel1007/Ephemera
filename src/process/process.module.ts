import { Module } from '@nestjs/common';
import { processServices } from './services';

@Module({
  providers: processServices,
  exports: processServices,
})
export class ProcessModule {}
