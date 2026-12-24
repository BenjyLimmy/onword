"""Memory, time and threads of this process."""

import ctypes
import os
import subprocess
import sys
import threading
import time

LIMIT_GB = 9.5
CACHE_BYTES = int(3e8)
MODEL_BYTES = int(8e9)

seconds_spent = {}


def add_time(name, seconds):
    seconds_spent[name] = seconds_spent.get(name, 0) + seconds


class timed:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        self.start = time.time()

    def __exit__(self, *_):
        add_time(self.name, time.time() - self.start)


def footprint():
    """Memory in GB, now and at its peak: two fields of rusage_info_v4 in <sys/resource.h>."""
    fields = (ctypes.c_uint64 * 40)()
    libproc = ctypes.CDLL("/usr/lib/libproc.dylib")
    libproc.proc_pid_rusage(os.getpid(), 4, ctypes.byref(fields))
    return fields[9] / 1e9, fields[30] / 1e9


def _is_gone(pid):
    try:
        os.kill(pid, 0)
        return False
    except ProcessLookupError:
        return True


def guard(boss=None):
    """Ends this process when it grows too large, or when the command that started it is gone: the
    process with the number `boss`."""

    def watch():
        while True:
            if boss and _is_gone(boss):
                os._exit(9)
            used, _ = footprint()
            if used > LIMIT_GB:
                sys.stderr.write(
                    f"the voice ended itself: it used {used:.1f} GB of memory, and may use {LIMIT_GB}\n"
                )
                sys.stderr.flush()
                os._exit(9)
            time.sleep(0.02)

    threading.Thread(target=watch, daemon=True).start()


def pressure():
    """1 is normal, 2 a warning, 4 critical."""
    command = ["sysctl", "-n", "kern.memorystatus_vm_pressure_level"]
    return int(subprocess.run(command, capture_output=True, text=True).stdout or 1)


def limit_memory():
    import mlx.core as mx

    mx.set_cache_limit(CACHE_BYTES)
    mx.set_memory_limit(MODEL_BYTES)


def free_memory():
    import gc

    import mlx.core as mx

    gc.collect()
    mx.clear_cache()


def later(work):
    """Does some work beside the rest; call what it returns for the result."""
    box = {}

    def run():
        try:
            box["result"] = work()
        except BaseException as error:
            box["error"] = error

    thread = threading.Thread(target=run, daemon=True)
    thread.start()

    def result():
        thread.join()
        if "error" in box:
            raise box["error"]
        return box["result"]

    return result
