import { Module } from '@nestjs/common';
import { webhookServices } from './services';
import { GithubWebhookController } from './controllers/github-webhook.controller';
import { ProcessModule } from '../process/process.module';

@Module({
  imports: [ProcessModule],
  providers: webhookServices,
  controllers: [GithubWebhookController],
  exports: webhookServices,
})
export class WebhookModule {}
