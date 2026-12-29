import {
  Check,
  Copy,
  FolderOpen,
  Link2,
  Redo2,
  Save,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type Design, dimension, products } from "./pricing";
import styles from "./project-tools.module.css";
import {
  decodeProject,
  type History,
  type Project,
  projects,
  saveProject,
  shareHash,
} from "./projects";

type Mode = "Проекты" | "Сохранить" | "Поделиться";
const LINK_LOAD_ERROR = "Не удалось открыть макет. Проверьте ссылку.";

export function ProjectTools({
  history,
  step,
  openDesign,
  invalid,
}: {
  history: History;
  step: (action: "undo" | "redo") => void;
  openDesign: (d: Design) => void;
  invalid: string;
}) {
  const d = history.current;
  const dialog = useRef<HTMLDialogElement>(null);
  const opening = useRef(0);
  const [mode, setMode] = useState<Mode>("Проекты");
  const [list, setList] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [message, report] = useState("");
  const [copied, setCopied] = useState(false);
  const load = useEffectEvent(() => {
    try {
      const design = decodeProject(location.hash);
      if (!design) return;
      openDesign(design);
      if (message === LINK_LOAD_ERROR) {
        report("");
        dialog.current?.close();
      }
      document
        .getElementById("design")
        ?.scrollIntoView({ behavior: "instant" });
    } catch {
      opening.current++;
      report(LINK_LOAD_ERROR);
      setMode("Проекты");
      dialog.current?.showModal();
    }
  });
  useEffect(() => {
    const read = () => load();
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  function show(next: Mode) {
    opening.current++;
    setMode(next);
    setCopied(false);
    setName(d.text.slice(0, 60));
    report("");
    setLink("");
    setList([]);
    try {
      if (next === "Поделиться") {
        if (!invalid)
          setLink(location.origin + location.pathname + shareHash(d));
      } else setList(projects());
    } catch {
      report("Не удалось прочитать данные макета.");
    }
    dialog.current?.showModal();
  }
  const exists = list.some((p) => p.name === name.trim());
  return (
    <>
      <div className={styles.bar}>
        <button
          type="button"
          title="Отменить"
          aria-label="Отменить"
          disabled={!history.past.length}
          onClick={() => step("undo")}
        >
          <Undo2 />
        </button>
        <button
          type="button"
          title="Повторить"
          aria-label="Повторить"
          disabled={!history.future.length}
          onClick={() => step("redo")}
        >
          <Redo2 />
        </button>
        <span />
        {(["Проекты", "Сохранить", "Поделиться"] as const).map((label) => (
          <button
            type="button"
            key={label}
            title={label}
            aria-label={label}
            onClick={() => show(label)}
          >
            {label === "Проекты" ? (
              <FolderOpen />
            ) : label === "Сохранить" ? (
              <Save />
            ) : (
              <Link2 />
            )}
            <span>{label}</span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} className={styles.dialog} aria-label={mode}>
        <div className={styles.top}>
          <h3>{mode}</h3>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {mode === "Проекты" ? (
          <>
            <p>Макеты в этом браузере</p>
            {!list.length && !message && (
              <p>Сохраните первый макет, чтобы вернуться к нему позже.</p>
            )}
            {list.map(({ name, design }) => (
              <button
                className={styles.entry}
                key={name}
                type="button"
                onClick={() => {
                  openDesign(design);
                  dialog.current?.close();
                }}
              >
                <strong>{name}</strong>
                <small>
                  {products[design.cat]?.name} · {dimension(design)}
                </small>
              </button>
            ))}
          </>
        ) : invalid ? (
          <p role="alert">{invalid}</p>
        ) : mode === "Сохранить" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                setList(saveProject(name, d));
                report("Макет сохранён в этом браузере.");
                setMode("Проекты");
              } catch {
                report(
                  "Не удалось сохранить макет. Проверьте доступ к хранилищу браузера.",
                );
              }
            }}
          >
            <label>
              Название макета
              <input
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <p>Проект останется в этом браузере.</p>
            <button
              type="submit"
              disabled={!name.trim()}
              className={styles.primary}
            >
              <Save />
              {exists ? "Заменить одноимённый макет" : "Сохранить макет"}
            </button>
          </form>
        ) : (
          link && (
            <>
              <p>
                В ссылке есть текст, настройки и логотип. Получатель откроет
                редактируемую копию без регистрации.
              </p>
              <input
                aria-label="Ссылка на макет"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                className={styles.primary}
                type="button"
                onClick={async () => {
                  const request = opening.current;
                  try {
                    await navigator.clipboard.writeText(link);
                    if (request !== opening.current || !dialog.current?.open)
                      return;
                    setCopied(true);
                    report("");
                  } catch {
                    if (request !== opening.current || !dialog.current?.open)
                      return;
                    report("Выделите ссылку и скопируйте её вручную.");
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {copied ? "Ссылка скопирована" : "Копировать ссылку"}
              </button>
            </>
          )
        )}
        {message && <p role="status">{message}</p>}
      </dialog>
    </>
  );
}
