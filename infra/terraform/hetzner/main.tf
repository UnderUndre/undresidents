terraform {
  required_version = ">= 1.7.0"
  required_providers {
    hcloud = {
      source  = "hetznercloud/hcloud"
      version = "~> 1.48"
    }
  }
}

variable "hcloud_token" {
  type      = string
  sensitive = true
}

variable "deployment_tier" {
  type        = string
  default     = "tier_a_cx33"
  description = "Supported tiers: tier_a_cx33 ($30/mo), tier_b_cpx31 (scale-out), tier_c_ccx23 (dedicated)"
}

variable "location" {
  type    = string
  default = "nbg1"
}

provider "hcloud" {
  token = var.hcloud_token
}

locals {
  server_type_map = {
    tier_a_cx33  = "cx33"
    tier_b_cpx31 = "cpx31"
    tier_c_ccx23 = "ccx23"
  }
}

resource "hcloud_firewall" "realestate_edge" {
  name = "realestate-edge-fw"

  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "443"
    source_ips = ["0.0.0.0/0", "::/0"]
  }

  rule {
    direction  = "in"
    protocol   = "tcp"
    port       = "80"
    source_ips = ["0.0.0.0/0", "::/0"]
  }
}

resource "hcloud_server" "realestate_node" {
  name        = "realestate-core-${var.deployment_tier}"
  image       = "ubuntu-24.04"
  server_type = lookup(local.server_type_map, var.deployment_tier, "cx33")
  location    = var.location
  firewall_ids = [hcloud_firewall.realestate_edge.id]
}

output "public_ipv4" {
  value = hcloud_server.realestate_node.ipv4_address
}
