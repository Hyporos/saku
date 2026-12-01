import { cn } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import AutocompleteInput from "../../../components/AutocompleteInput";
import { Field } from "./Field";
import { useAdminContext } from "../context";
import { rgbCss } from "../utils";
import { GRAPH_COLORS, inputCls } from "../constants";
import { Button } from "../../../components/Button";
import Drawer from "../../../components/Drawer";
import { useBusy } from "../../../hooks/useBusy";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const DrawerFields = () => {
  const { drawer, updateField, liveCharacters, liveScores } = useAdminContext();
  const { section, mode, data } = drawer;
  const isCreate = mode === "create";

  switch (section) {
    case "users":
      return (
        <>
          {isCreate ? (
            <Field label="Discord ID">
              <input
                className={inputCls}
                value={data.id ?? ""}
                onChange={(e) => updateField("id", e.target.value)}
                placeholder="e.g. 631337640754675725"
              />
            </Field>
          ) : (
            <div className="flex flex-col gap-0.5 pb-1">
              <p className="text-white font-medium">{data.username ?? "Unknown User"}</p>
              <p className="text-tertiary/50 text-xs font-mono">{data.id}</p>
            </div>
          )}
          <Field label="Graph Colour">
            <div className="flex items-center gap-3">
              <span
                className="rounded-full w-7 h-7 flex-shrink-0 border border-white/10"
                style={{ backgroundColor: rgbCss(data.graphColor ?? "255,189,213") }}
              />
              <select
                className={inputCls}
                value={data.graphColor ?? ""}
                onChange={(e) => updateField("graphColor", e.target.value)}
              >
                {GRAPH_COLORS.map(({ name, value }) => (
                  <option key={value} value={value}>{name}</option>
                ))}
              </select>
            </div>
          </Field>
        </>
      );

    case "characters":
      return (
        <>
          <Field label="Name" hint="Character names are case-sensitive.">
            <input
              className={inputCls}
              value={data.name ?? ""}
              onChange={(e) => updateField("name", e.target.value)}
              disabled={!isCreate}
            />
          </Field>
          <Field label="Member Since">
            <DatePicker
              value={data.memberSince ?? ""}
              onChange={(v) => updateField("memberSince", v)}
              align="right"
            />
          </Field>
          <Field
            label="Avatar URL"
            hint="Auto-fetched from MapleStory rankings. Only update if auto-fetch fails."
          >
            <input
              className={inputCls}
              value={data.avatar ?? ""}
              onChange={(e) => updateField("avatar", e.target.value)}
              placeholder="https://..."
            />
          </Field>
          <Field label="Owner (Discord ID)">
            <input
              className={inputCls}
              value={data.userId ?? ""}
              onChange={(e) => updateField("userId", e.target.value)}
              disabled={!isCreate}
              placeholder="e.g. 631337640754675725"
            />
          </Field>
        </>
      );

    case "scores": {
      const dateTaken =
        isCreate &&
        !!data.character &&
        !!data.date &&
        liveScores.some((s) => s.character === data.character && s.date === data.date);
      return (
        <>
          <Field label="Character">
            {isCreate && !data._fromCharDetail ? (
              <AutocompleteInput
                value={data.character ?? ""}
                onChange={(v) => updateField("character", v)}
                suggestions={liveCharacters.map((c) => c.name)}
                placeholder="e.g. Dánnis"
                inputClassName={inputCls}
                requireSelection
              />
            ) : (
              <input
                className={cn(inputCls, "text-tertiary-heading")}
                value={data.character ?? ""}
                disabled
                readOnly
              />
            )}
          </Field>
          <Field label="Date">
            <DatePicker
              mode="single"
              value={data.date ?? ""}
              onChange={(v) => updateField("date", v)}
              wednesdayOnly
              disabledDates={
                liveScores
                  .filter((s) =>
                    s.character === (data.character ?? "") &&
                    (!isCreate ? s.date !== data.date : true)
                  )
                  .map((s) => s.date)
              }
              placeholder="Select Date"
              align="right"
              subtle
              invalid={dateTaken}
            />
            {dateTaken && (
              <p className="text-danger-text text-xs">
                A score for this character on this date already exists.
              </p>
            )}
          </Field>
          <Field label="Score">
            <input
              type="number"
              className={`${inputCls} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
              value={data.score ?? ""}
              onChange={(e) => updateField("score", e.target.value)}
              placeholder="0"
              min={0}
            />
          </Field>
        </>
      );
    }

    case "exceptions":
      return (
        <>
          <Field label="Character Name" hint="The real (correct) character name.">
            <AutocompleteInput
              value={data.name ?? ""}
              onChange={(v) => updateField("name", v)}
              suggestions={liveCharacters.map((c) => c.name)}
              placeholder="e.g. Dánnis"
              inputClassName={inputCls}
              requireSelection
            />
          </Field>
          <Field
            label="Exception"
            hint="The incorrect name that the scanner picked up."
          >
            <input
              className={inputCls}
              value={data.exception ?? ""}
              onChange={(e) => updateField("exception", e.target.value)}
              placeholder="e.g. Danniz"
            />
          </Field>
        </>
      );
  }
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const DrawerPanel = () => {
  const { drawer, closeDrawer, handleSave, liveScores } = useAdminContext();
  const [saving, runSave] = useBusy();

  const { section, mode, data } = drawer;

  const isBlank = (v: unknown) => v === "" || v === undefined || v === null;
  // The first field a new record still needs, named as its label reads
  const missingField =
    mode !== "create"
      ? null
      : section === "scores"
        ? isBlank(data.character) ? "Character" : isBlank(data.date) ? "Date" : isBlank(data.score) ? "Score" : null
        : section === "exceptions"
          ? isBlank(data.name) ? "Character Name" : isBlank(data.exception) ? "Exception" : null
          : null;

  const submitDisabled =
    mode === "create" && (
      missingField !== null ||
      (section === "scores" && liveScores.some((s) => s.character === data.character && s.date === data.date))
    );


  const drawerTitle = `${mode === "create" ? "New" : "Edit"} ${section.slice(0, -1)}`;
  const drawerSubtitle = mode === "create"
    ? section === "scores"
      ? "Add a new score to the database"
      : section === "exceptions"
      ? "Add a new exception to the database"
      : `Add a new record to the ${section} collection`
    : `Modify this record in the ${section} collection`;

  return (
    <Drawer
      isOpen={drawer.isOpen}
      onClose={closeDrawer}
      title={<span className="capitalize">{drawerTitle}</span>}
      subtitle={drawerSubtitle}
      footer={
        <div className="flex flex-col gap-3 w-full">
          {missingField && <p className="text-xs text-tertiary/50">Fill in {missingField} first.</p>}
          <div className="flex gap-3">
            <Button
              variant="primary"
              size="lg"
              disabled={submitDisabled}
              loading={saving}
              onClick={() => runSave(handleSave)}
              className="flex-1"
            >
              {mode === "create" ? "Create" : "Save Changes"}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={closeDrawer}
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      }
    >
      <DrawerFields />
    </Drawer>
  );
};
