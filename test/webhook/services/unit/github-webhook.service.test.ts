import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { GithubWebhookService } from '../../../../src/webhook/services/github-webhook.service';
import type { ListProjectsService } from '../../../../src/process/services/list-projects.service';
import type { InstallProjectService } from '../../../../src/process/services/install-project.service';
import type { GithubPullRequestWebhookPayload } from '../../../../src/webhook/types/github-pull-request-webhook-payload.type';

const buildPayload = (
  overrides: Partial<GithubPullRequestWebhookPayload> = {},
): GithubPullRequestWebhookPayload => ({
  action: 'opened',
  number: 1,
  pull_request: {
    id: 1,
    node_id: 'PR_node',
    number: 1,
    state: 'open',
    locked: false,
    title: 'Test PR',
    user: {
      login: 'octocat',
      id: 1,
      node_id: 'U_node',
      avatar_url: '',
      html_url: '',
      type: 'User',
    },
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
  ...overrides,
});

describe('GithubWebhookService', () => {
  let service: GithubWebhookService;
  let listProjectsService: { execute: ReturnType<typeof vi.fn> };
  let installProjectService: { install: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    listProjectsService = { execute: vi.fn() };
    installProjectService = { install: vi.fn() };
    vi.spyOn(console, 'log').mockImplementation(() => {});
    service = new GithubWebhookService(
      listProjectsService as unknown as ListProjectsService,
      installProjectService as unknown as InstallProjectService,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('execute', () => {
    it('should throw BadRequestException when base.ref is not homolog', () => {
      const payload = buildPayload({
        pull_request: {
          ...buildPayload().pull_request,
          base: {
            ...buildPayload().pull_request.base,
            ref: 'main',
          },
        },
      });

      expect(() => service.execute(payload)).toThrow(BadRequestException);
      expect(() => service.execute(payload)).toThrow(
        'Somente PRs para branch homolog',
      );
      expect(listProjectsService.execute).not.toHaveBeenCalled();
      expect(installProjectService.install).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when head.ref is empty', () => {
      const payload = buildPayload({
        pull_request: {
          ...buildPayload().pull_request,
          head: { ...buildPayload().pull_request.head, ref: '' },
        },
      });

      expect(() => service.execute(payload)).toThrow(BadRequestException);
      expect(() => service.execute(payload)).toThrow(
        'Sem a branch que o PR foi feito',
      );
      expect(listProjectsService.execute).not.toHaveBeenCalled();
      expect(installProjectService.install).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when repository.name is empty', () => {
      const payload = buildPayload({
        repository: { ...buildPayload().repository, name: '' },
      });

      expect(() => service.execute(payload)).toThrow(BadRequestException);
      expect(() => service.execute(payload)).toThrow(
        'Nome do projeto não encontrado no payload',
      );
      expect(listProjectsService.execute).not.toHaveBeenCalled();
      expect(installProjectService.install).not.toHaveBeenCalled();
    });

    it('should call installProjectService.install when the project is not in the local list', () => {
      const payload = buildPayload();
      listProjectsService.execute.mockReturnValue(['other-project']);

      const result = service.execute(payload);

      expect(listProjectsService.execute).toHaveBeenCalledTimes(1);
      expect(installProjectService.install).toHaveBeenCalledTimes(1);
      expect(installProjectService.install).toHaveBeenCalledWith('my-repo');
      expect(result).toEqual({ received: true, projects: ['other-project'] });
    });

    it('should not call installProjectService.install when the project already exists locally', () => {
      const payload = buildPayload();
      listProjectsService.execute.mockReturnValue(['my-repo', 'other-project']);

      const result = service.execute(payload);

      expect(listProjectsService.execute).toHaveBeenCalledTimes(1);
      expect(installProjectService.install).not.toHaveBeenCalled();
      expect(result).toEqual({
        received: true,
        projects: ['my-repo', 'other-project'],
      });
    });

    it('should call installProjectService.install when listProjects returns null', () => {
      const payload = buildPayload();
      listProjectsService.execute.mockReturnValue(null);

      const result = service.execute(payload);

      expect(listProjectsService.execute).toHaveBeenCalledTimes(1);
      expect(installProjectService.install).toHaveBeenCalledTimes(1);
      expect(installProjectService.install).toHaveBeenCalledWith('my-repo');
      expect(result).toEqual({ received: true, projects: null });
    });
  });
});
