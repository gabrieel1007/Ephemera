import { Injectable, OnModuleInit } from '@nestjs/common';
import { execSync } from 'child_process';
import { dirname, join } from 'path';

@Injectable()
export class InstallProjectService implements OnModuleInit {
  onModuleInit() {
    if (!process.env.GIT_REPO_URL) {
      throw new Error('GIT_REPO_URL não definida nas variáveis de ambiente');
    }
  }

  public install(projectName: string): void {
    const baseUrl = process.env.GIT_REPO_URL!;
    const repoUrl = `${baseUrl.replace(/\/$/, '')}/${projectName}.git`;
    const parentDir = dirname(process.cwd());
    const targetPath = join(parentDir, projectName);
    execSync(`git clone ${repoUrl} ${targetPath}`, { stdio: 'inherit' });
  }
}
