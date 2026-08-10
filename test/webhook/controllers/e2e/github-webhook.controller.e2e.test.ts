import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import { BadRequestException, type INestApplication } from '@nestjs/common';
import type { Server } from 'http';
import request from 'supertest';
import { GithubWebhookController } from '../../../../src/webhook/controllers/github-webhook.controller';
import { GithubWebhookService } from '../../../../src/webhook/services/github-webhook.service';
import type { GithubPullRequestWebhookPayload } from '../../../../src/webhook/types/github-pull-request-webhook-payload.type';

const buildPayload = (): GithubPullRequestWebhookPayload => ({
  action: 'opened',
  number: 1,
  pull_request: {
    id: 1,
    node_id: 'PR_node',
    number: 1,
    state: 'open',
    locked: false,
    title: 'Test PR',
    user: {} as never,
    body: null,
    draft: false,
    merged: false,
    merged_at: null,
    merge_commit_sha: null,
    html_url: '',
    diff_url: '',
    patch_url: '',
    head: {
      label: 'octocat:feature-branch',
      ref: 'feature-branch',
      sha: 'abc123',
      user: {} as never,
      repo: {} as never,
    },
    base: {
      label: 'org:homolog',
      ref: 'homolog',
      sha: 'def456',
      user: {} as never,
      repo: {} as never,
    },
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  repository: {
    id: 1,
    node_id: 'R_node',
    name: 'my-repo',
    full_name: 'org/my-repo',
    private: false,
    html_url: '',
    clone_url: '',
    ssh_url: '',
    default_branch: 'main',
    owner: {} as never,
  },
  sender: {} as never,
});

describe('GithubWebhookController (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let githubWebhookService: { execute: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    githubWebhookService = { execute: vi.fn() };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [GithubWebhookController],
      providers: [
        {
          provide: GithubWebhookService,
          useValue: githubWebhookService,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterEach(async () => {
    await app.close();
  });

  it('should call the service and return 201 when the event is pull_request', async () => {
    const payload = buildPayload();
    githubWebhookService.execute.mockReturnValue({ received: true });

    await request(server)
      .post('/webhooks')
      .set('x-github-event', 'pull_request')
      .set('x-hub-signature-256', 'sha256=abc')
      .send(payload)
      .expect(201)
      .expect({ received: true });

    expect(githubWebhookService.execute).toHaveBeenCalledTimes(1);
    expect(githubWebhookService.execute).toHaveBeenCalledWith(payload);
  });

  it('should return 201 with the not-processed message when the event is ping', async () => {
    const payload = buildPayload();

    await request(server)
      .post('/webhooks')
      .set('x-github-event', 'ping')
      .set('x-hub-signature-256', 'sha256=abc')
      .send(payload)
      .expect(201)
      .expect({
        message: 'Evento ping recebido, mas não será processado.',
      });

    expect(githubWebhookService.execute).not.toHaveBeenCalled();
  });

  it('should return 201 with the not-processed message when the event is push', async () => {
    const payload = buildPayload();

    await request(server)
      .post('/webhooks')
      .set('x-github-event', 'push')
      .send(payload)
      .expect(201)
      .expect({
        message: 'Evento push recebido, mas não será processado.',
      });

    expect(githubWebhookService.execute).not.toHaveBeenCalled();
  });

  it('should return 201 with the not-processed message when the event header is missing', async () => {
    const payload = buildPayload();

    await request(server).post('/webhooks').send(payload).expect(201).expect({
      message: 'Evento undefined recebido, mas não será processado.',
    });

    expect(githubWebhookService.execute).not.toHaveBeenCalled();
  });

  it('should return 400 when the service throws BadRequestException', async () => {
    githubWebhookService.execute.mockImplementation(() => {
      throw new BadRequestException('Somente PRs para branch homolog');
    });

    await request(server)
      .post('/webhooks')
      .set('x-github-event', 'pull_request')
      .send(buildPayload())
      .expect(400)
      .expect({
        statusCode: 400,
        message: 'Somente PRs para branch homolog',
        error: 'Bad Request',
      });
  });
});
