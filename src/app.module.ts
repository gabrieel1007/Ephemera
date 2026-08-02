import { Module } from '@nestjs/common';
import { GithubWebhookService } from './webhook/services/github-webhook.service';
import { GithubWebhookController } from './webhook/controllers/github-webhook.controller';

@Module({
  imports: [],
  providers: [GithubWebhookService],
  controllers: [GithubWebhookController],
})
export class AppModule {}
