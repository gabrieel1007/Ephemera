import { Injectable } from '@nestjs/common';
import { readdirSync } from 'fs';
import { dirname, basename } from 'path';

@Injectable()
export class ListProjectsService {
  public execute(): string[] | null {
    const currentDir = process.cwd();
    const parentDir = dirname(currentDir);
    const currentProjectName = basename(currentDir);

    const entries = readdirSync(parentDir, { withFileTypes: true });
    const projects = entries
      .filter(
        (entry) => entry.isDirectory() && entry.name !== currentProjectName,
      )
      .map((entry) => entry.name);

    if (projects.length === 0) {
      return null;
    }

    return projects;
  }
}
