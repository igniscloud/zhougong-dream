project = {
  name = "zhougong-dream"
  domain = "prj-267bb0f2e22255e9.igniscloud.app"
}

listeners = [
  {
    name = "public"
    protocol = "http"
  }
]

exposes = [
  {
    name = "api"
    listener = "public"
    service = "api"
    path = "/api"
  },
  {
    name = "web"
    listener = "public"
    service = "web"
    path = "/"
  }
]

services = [
  {
    name = "api"
    kind = "http"
    path = "services/api"
    http = {
      component = "target/wasm32-wasip2/release/api.wasm"
      base_path = "/"
    }
    env = {
      APP_NAME = "zhougong-dream"
      MINIMAX_MODEL = "MiniMax-M2.7"
      MINIMAX_BASE_URL = "https://api.minimaxi.com/v1"
    }
    secrets = {
      MINIMAX_API_KEY = "secret://minimax-api-key"
    }
    resources = {
      cpu_time_limit_ms = 30000
      memory_limit_bytes = 134217728
    }
  },
  {
    name = "web"
    kind = "frontend"
    path = "services/web"
    frontend = {
      build_command = ["npm", "run", "build"]
      output_dir = "dist"
      spa_fallback = true
    }
  }
]
