import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { execSync } from 'child_process';
import * as path from 'path';
import { InstallProjectService } from '../../../../src/process/services/install-project.service';

vi.mock('child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('child_process')>();
  return {
    ...actual,
    execSync: vi.fn(),
  };
});

describe('InstallProjectService', () => {
  let service: InstallProjectService;
  const originalGitRepoUrl = process.env.GIT_REPO_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(process, 'cwd').mockReturnValue('/home/user/projects/ephemera');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    process.env.GIT_REPO_URL = 'https://github.com/myorg';
    service = new InstallProjectService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGitRepoUrl === undefined) {
      delete process.env.GIT_REPO_URL;
    } else {
      process.env.GIT_REPO_URL = originalGitRepoUrl;
    }
  });

  describe('onModuleInit', () => {
    it('should not throw when GIT_REPO_URL is set', () => {
      expect(() => service.onModuleInit()).not.toThrow();
    });

    it('should throw when GIT_REPO_URL is not set', () => {
      delete process.env.GIT_REPO_URL;

      expect(() => service.onModuleInit()).toThrow(
        'GIT_REPO_URL não definida nas variáveis de ambiente',
      );
    });
  });

  describe('install', () => {
    it('should clone the repository into the parent directory of the current project', () => {
      service.install('my-project');

      expect(execSync).toHaveBeenCalledTimes(1);
      const [command, options] = vi.mocked(execSync).mock.calls[0];
      expect(command).toBe(
        `git clone https://github.com/myorg/my-project.git ${path.join('/home/user/projects', 'my-project')}`,
      );
      expect(options).toEqual({ stdio: 'inherit' });
    });

    it('should strip trailing slash from GIT_REPO_URL', () => {
      process.env.GIT_REPO_URL = 'https://github.com/myorg/';

      service.install('my-project');

      const [command] = vi.mocked(execSync).mock.calls[0];
      expect(command).toBe(
        `git clone https://github.com/myorg/my-project.git ${path.join('/home/user/projects', 'my-project')}`,
      );
    });

    it('should support SSH-style GIT_REPO_URL values', () => {
      process.env.GIT_REPO_URL = 'git@github.com:myorg';

      service.install('my-project');

      const [command] = vi.mocked(execSync).mock.calls[0];
      expect(command).toBe(
        `git clone git@github.com:myorg/my-project.git ${path.join('/home/user/projects', 'my-project')}`,
      );
    });

    it('should compute the target path from the mocked cwd', () => {
      vi.spyOn(process, 'cwd').mockReturnValue('/srv/apps/ephemera');

      service.install('client-app');

      const [command] = vi.mocked(execSync).mock.calls[0];
      expect(command).toBe(
        `git clone https://github.com/myorg/client-app.git ${path.join('/srv/apps', 'client-app')}`,
      );
    });

    it('should propagate execSync errors', () => {
      vi.mocked(execSync).mockImplementation(() => {
        throw new Error('git clone failed: repository not found');
      });

      expect(() => service.install('my-project')).toThrow(
        'git clone failed: repository not found',
      );
    });
  });
});
