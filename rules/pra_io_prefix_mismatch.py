import importlib
import os
import shutil
import subprocess
from pathlib import Path


# ruleid: pra-io-prefix-mismatch
def get_user_id(token: str) -> str:
    return token.split(".")[0]


# ok: pra-io-prefix-mismatch
def read_pid_lines(pid_path: Path) -> list[str]:
    with open(pid_path) as pid_file:
        return pid_file.readlines()


# ok: pra-io-prefix-mismatch
def read_pid_text(pid_path: Path) -> str:
    return open(pid_path).read()


# ok: pra-io-prefix-mismatch
def read_pid_file(pid_path: Path) -> int:
    return int(pid_path.read_text().strip())


# ok: pra-io-prefix-mismatch
def write_pid_file(pid_path: Path, pid_value: int) -> None:
    pid_path.write_text(str(pid_value))


# ok: pra-io-prefix-mismatch
def load_config(config_path: Path) -> bytes:
    return config_path.read_bytes()


# ok: pra-io-prefix-mismatch
def save_payload(payload_path: Path, payload: bytes) -> None:
    payload_path.write_bytes(payload)


# ok: pra-io-prefix-mismatch
def get_state_files(state_directory: Path) -> list[Path]:
    return [entry for entry in state_directory.iterdir() if entry.is_file()]


# ok: pra-io-prefix-mismatch
def save_pid_cleanup(pid_path: Path) -> None:
    pid_path.unlink()


# ok: pra-io-prefix-mismatch
def write_state_directory_init(state_directory: Path) -> None:
    state_directory.mkdir(parents=True, exist_ok=True)


# ok: pra-io-prefix-mismatch
def read_marker_file(marker_path: Path) -> str:
    return marker_path.read_text()


# ok: pra-io-prefix-mismatch
def query_marker_present(marker_path: Path) -> bool:
    return marker_path.exists()


# ok: pra-io-prefix-mismatch
def load_log_files(log_directory: Path) -> list[Path]:
    return list(log_directory.glob("*.log"))


# ok: pra-io-prefix-mismatch
def save_empty_directory_pruned(directory_path: Path) -> None:
    directory_path.rmdir()


# ok: pra-io-prefix-mismatch
async def read_async_state_file(state_path: Path) -> str:
    return state_path.read_text()


# ok: pra-io-prefix-mismatch
def read_pid_path_lines(pid_path: Path) -> list[str]:
    with pid_path.open() as pid_file:
        return pid_file.readlines()


# ok: pra-io-prefix-mismatch
def load_outputs(module_name: str) -> object:
    return importlib.import_module(module_name)


# ok: pra-io-prefix-mismatch
def get_resolved_path(link_path: Path) -> Path:
    return link_path.resolve()


# ok: pra-io-prefix-mismatch
def read_real_path(link_path: str) -> str:
    return os.path.realpath(link_path)


# ok: pra-io-prefix-mismatch
def write_nats_config(target_path: str, source_path: str) -> None:
    shutil.copyfile(source_path, target_path)


# ok: pra-io-prefix-mismatch
def write_environment_file(command: list[str]) -> None:
    subprocess.run(command, check=True)


# ok: pra-io-prefix-mismatch
def fetch_remote_archive(url: str, destination: str) -> None:
    subprocess.check_call(["curl", "-fsSL", url, "-o", destination])
