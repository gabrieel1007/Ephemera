export type GithubPullRequestAction =
  | 'opened'
  | 'edited'
  | 'closed'
  | 'reopened'
  | 'synchronize'
  | 'assigned'
  | 'unassigned'
  | 'review_requested'
  | 'review_request_removed'
  | 'ready_for_review'
  | 'converted_to_draft'
  | 'labeled'
  | 'unlabeled'
  | 'locked'
  | 'unlocked'
  | 'auto_merge_enabled'
  | 'auto_merge_disabled';

export type GithubUser = {
  login: string;
  id: number;
  node_id: string;
  avatar_url: string;
  html_url: string;
  type: string;
};

export type GithubRepository = {
  id: number;
  node_id: string;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  clone_url: string;
  ssh_url: string;
  default_branch: string;
  owner: GithubUser;
};

export type GithubBranchRef = {
  label: string;
  ref: string;
  sha: string;
  user: GithubUser;
  repo: GithubRepository;
};

export type GithubPullRequest = {
  id: number;
  node_id: string;
  number: number;
  state: 'open' | 'closed';
  locked: boolean;
  title: string;
  user: GithubUser;
  body: string | null;
  draft: boolean;
  merged: boolean;
  merged_at: string | null;
  merge_commit_sha: string | null;
  html_url: string;
  diff_url: string;
  patch_url: string;
  head: GithubBranchRef;
  base: GithubBranchRef;
  created_at: string;
  updated_at: string;
};

export type GithubPullRequestWebhookPayload = {
  action: GithubPullRequestAction;
  number: number;
  pull_request: GithubPullRequest;
  repository: GithubRepository;
  sender: GithubUser;
};
