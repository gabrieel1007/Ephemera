import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync } from 'fs';
import * as path from 'path';
import { ListProjectsService } from '../../../../src/process/services/list-projects.service';

vi.mock('fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs')>();
  return {
    ...actual,
    readdirSync: vi.fn(),
  };
});

const buildDirent = (name: string, isDirectory: boolean) =>
  ({
    name,
    isDirectory: () => isDirectory,
    isFile: () => !isDirectory,
    isBlockDevice: () => false,
    isCharacterDevice: () => false,
    isSymbolicLink: () => false,
    isFIFO: () => false,
    isSocket: () => false,
  }) as never;

describe('ListProjectsService', () => {
  let service: ListProjectsService;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(process, 'cwd').mockReturnValue('/home/user/projects/ephemera');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    service = new ListProjectsService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('execute', () => {
    it('should return the directory names excluding the current project', () => {
      vi.mocked(readdirSync).mockReturnValue([
        buildDirent('project-a', true),
        buildDirent('project-b', true),
        buildDirent('ephemera', true),
      ]);

      const result = service.execute();

      expect(readdirSync).toHaveBeenCalledWith('/home/user/projects', {
        withFileTypes: true,
      });
      expect(result).toEqual(['project-a', 'project-b']);
    });

    it('should filter out non-directory entries', () => {
      vi.mocked(readdirSync).mockReturnValue([
        buildDirent('project-a', true),
        buildDirent('README.md', false),
        buildDirent('project-b', true),
        buildDirent('package.json', false),
      ]);

      const result = service.execute();

      expect(result).toEqual(['project-a', 'project-b']);
    });

    it('should return null when only the current project directory exists', () => {
      vi.mocked(readdirSync).mockReturnValue([
        buildDirent('ephemera', true),
        buildDirent('README.md', false),
      ]);

      const result = service.execute();

      expect(result).toBeNull();
    });

    it('should return null when the parent directory is empty', () => {
      vi.mocked(readdirSync).mockReturnValue([]);

      const result = service.execute();

      expect(result).toBeNull();
    });

    it('should throw when readdirSync fails', () => {
      vi.mocked(readdirSync).mockImplementation(() => {
        throw new Error('ENOENT: no such file or directory');
      });

      expect(() => service.execute()).toThrow(
        'ENOENT: no such file or directory',
      );
    });

    it('should compute parentDir from the mocked cwd using path.dirname', () => {
      vi.spyOn(process, 'cwd').mockReturnValue('/a/b/c');
      vi.mocked(readdirSync).mockReturnValue([buildDirent('x', true)]);

      service.execute();

      expect(readdirSync).toHaveBeenCalledWith(path.dirname('/a/b/c'), {
        withFileTypes: true,
      });
    });
  });
});
