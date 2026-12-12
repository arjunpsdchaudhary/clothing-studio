import { useEffect, useState } from "react";
import type { CommandError } from "@clothing-studio/canvas-core";
import { EditorRoot } from "@clothing-studio/editor-ui";
import { createSampleEngine } from "./sampleDesign";

export function App() {
  const [engine] = useState(createSampleEngine);
  const [error, setError] = useState<CommandError | undefined>(undefined);

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  return (
    <div className="playground">
      <EditorRoot
        engine={engine}
        onCommandError={setError}
        ariaLabel="Clothing Studio playground editor"
      />

      {error ? (
        <div className="playground-error" role="alert">
          <span>
            {error.code}: {error.message}
          </span>
          <button type="button" onClick={() => setError(undefined)}>
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
