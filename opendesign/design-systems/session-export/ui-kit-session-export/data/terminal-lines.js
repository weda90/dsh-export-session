/* Generated from docs/designs/template.html — exact terminal segments. */

export const terminalFailed = [
  [
    {
      "c": "p",
      "t": "$ "
    },
    {
      "c": "cmd",
      "t": "cargo test http::"
    }
  ],
  [
    {
      "c": "g",
      "t": "   Compiling"
    },
    {
      "t": " agentkit v0.1.0"
    }
  ],
  [
    {
      "c": "r1",
      "t": "error[E0425]"
    },
    {
      "t": ": cannot find function `sleep` in this scope"
    }
  ],
  [
    {
      "t": "  "
    },
    {
      "c": "b",
      "t": "-->"
    },
    {
      "t": " src/http.rs:22:22"
    }
  ],
  [
    {
      "t": "   "
    },
    {
      "c": "b",
      "t": "|"
    }
  ],
  [
    {
      "c": "b",
      "t": "22 |"
    },
    {
      "t": "             _ => sleep(delay).await,"
    }
  ],
  [
    {
      "t": "   "
    },
    {
      "c": "b",
      "t": "|"
    },
    {
      "t": "                  "
    },
    {
      "c": "r1",
      "t": "^^^^^"
    },
    {
      "t": " not found in this scope"
    }
  ],
  [
    {
      "c": "y",
      "t": "help"
    },
    {
      "t": ": consider importing this function"
    }
  ],
  [
    {
      "c": "d",
      "t": "   use tokio::time::sleep;"
    }
  ],
  [],
  [
    {
      "c": "r1",
      "t": "error"
    },
    {
      "t": ": could not compile `agentkit` (lib test) due to 1 previous error"
    }
  ]
];

export const terminalOk = [
  [
    {
      "c": "p",
      "t": "$ "
    },
    {
      "c": "cmd",
      "t": "cargo test http::"
    }
  ],
  [
    {
      "c": "g",
      "t": "   Compiling"
    },
    {
      "t": " agentkit v0.1.0"
    }
  ],
  [
    {
      "c": "g",
      "t": "    Finished"
    },
    {
      "t": " test profile in 2.88s"
    }
  ],
  [
    {
      "c": "g",
      "t": "     Running"
    },
    {
      "t": " unittests src/lib.rs"
    }
  ],
  [],
  [
    {
      "t": "running 3 tests"
    }
  ],
  [
    {
      "t": "test http::retry_gives_up_after_max ... "
    },
    {
      "c": "g",
      "t": "ok"
    }
  ],
  [
    {
      "t": "test http::retry_skips_4xx ... "
    },
    {
      "c": "g",
      "t": "ok"
    }
  ],
  [
    {
      "t": "test http::retry_succeeds_after_503 ... "
    },
    {
      "c": "g",
      "t": "ok"
    }
  ],
  [],
  [
    {
      "t": "test result: "
    },
    {
      "c": "g",
      "t": "ok"
    },
    {
      "t": ". 3 passed; 0 failed; finished in 0.61s"
    }
  ]
];
