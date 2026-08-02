import { BadRequestException, Injectable } from '@nestjs/common';
import { GithubPullRequestWebhookPayload } from '../types/github-pull-request-webhook-payload.type';

@Injectable()
export class GithubWebhookService {
  async handle(
    paylaod: GithubPullRequestWebhookPayload,
    event: string,
    signature: string,
  ) {
    if (paylaod.pull_request.base.ref !== 'homolog') {
      throw new BadRequestException('Somente PRs para branch homolog');
    }
    if (!paylaod.pull_request.head.ref) {
      throw new BadRequestException('Sem branch que o PR foi feito');
    }
    return { received: true };
  }
}
