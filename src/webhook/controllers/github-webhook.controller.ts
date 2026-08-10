import { Body, Controller, Headers, Post } from '@nestjs/common';
import { GithubWebhookService } from '../services/github-webhook.service';
import { type GithubPullRequestWebhookPayload } from '../types/github-pull-request-webhook-payload.type';

@Controller('webhooks')
export class GithubWebhookController {
  constructor(private readonly githubWebhookService: GithubWebhookService) {}

  @Post()
  handle(
    @Body() body: GithubPullRequestWebhookPayload,
    @Headers('x-github-event') event: string,
    @Headers('x-hub-signature-256') signature: string,
  ) {
    if (event != 'pull_request') {
      return {
        message: `Evento ${event} recebido, mas não será processado.`,
      };
    }
    return this.githubWebhookService.execute(body);
  }
}
