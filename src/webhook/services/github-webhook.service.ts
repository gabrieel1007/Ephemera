import { ListProjectsService } from '../../process/services/list-projects.service';
import { InstallProjectService } from '../../process/services/install-project.service';
import { BadRequestException, Injectable } from '@nestjs/common';
import { GithubPullRequestWebhookPayload } from '../types/github-pull-request-webhook-payload.type';

@Injectable()
export class GithubWebhookService {
  constructor(
    private readonly listProjectsService: ListProjectsService,
    private readonly installProjectService: InstallProjectService,
  ) {}

  execute(paylaod: GithubPullRequestWebhookPayload) {
    if (paylaod.pull_request.base.ref !== 'homolog') {
      throw new BadRequestException('Somente PRs para branch homolog');
    }
    if (!paylaod.pull_request.head.ref) {
      throw new BadRequestException('Sem a branch que o PR foi feito');
    }
    if (!paylaod.repository.name) {
      throw new BadRequestException(
        'Nome do projeto não encontrado no payload',
      );
    }

    const projects = this.listProjects();
    const nameProject = paylaod.repository.name;

    this.ensureProjectExists(nameProject, projects);

    return { received: true, projects };
  }

  private listProjects(): string[] | null {
    return this.listProjectsService.execute();
  }

  private ensureProjectExists(
    name: string,
    projectsCurrentPath: string[] | null,
  ) {
    if (!projectsCurrentPath) {
      this.installProjectService.install(name);
      return;
    }

    const projectsExists = projectsCurrentPath.some((item) => item === name);

    if (!projectsExists) {
      this.installProjectService.install(name);
    }
  }
}
