variable "aws_region" {
  description = "AWS Region for Eduvia deployment"
  type        = string
  default     = "us-east-1"
}

variable "instance_type" {
  description = "EC2 instance type for the single-node K3s cluster (t4g.large = 2 vCPU, 8 GiB ARM64)"
  type        = string
  default     = "t4g.large"
}

variable "ami_arch" {
  description = "Ubuntu AMI architecture: arm64 (for t4g.*) or amd64 (for t3a.* / t3.*)"
  type        = string
  default     = "arm64"
}

variable "use_spot" {
  description = "Use a persistent EC2 Spot instance with stop-on-interruption"
  type        = bool
  default     = true
}

variable "root_volume_size" {
  description = "EBS gp3 root disk size in GiB"
  type        = number
  default     = 40
}

variable "ssh_public_key" {
  description = "SSH public key string for accessing the EC2 VM"
  type        = string
}

variable "backup_bucket_name" {
  description = "Globally unique S3 bucket name for persistent MySQL backups"
  type        = string
}

variable "backup_retention_days" {
  description = "Days to retain historical timestamped backups under history/ in S3"
  type        = number
  default     = 14
}

variable "auto_shutdown_minutes" {
  description = "Auto-shutdown safety timer in minutes after boot (0 disables). Runs a verified DB backup before poweroff."
  type        = number
  default     = 360
}

variable "allowed_ssh_cidr" {
  description = "CIDR block allowed to SSH (port 22)"
  type        = string
  default     = "0.0.0.0/0"
}

variable "allowed_k3s_cidr" {
  description = "CIDR block allowed to access K3s API (port 6443)"
  type        = string
  default     = "0.0.0.0/0"
}
