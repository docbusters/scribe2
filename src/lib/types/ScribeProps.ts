import type { BaseComponent } from "../domain/components/Component.js";
import type { CollectionValue, DataValue, PrimitiveValue } from "../domain/data/DataValue.js";
import type { Document, BindingsDefinition } from "../domain/Document.js";
import type { ComponentRegistry } from "../registry/ComponentRegistry.js";
import type { CustomBindingUsages } from "../utils/bindingUsages.js";

export type ScribeMode = "edit" | "view";

/** The detail of the `documentchange` event: the document after the change, and the custom bindings that document uses */
export interface DocumentChangeDetail<C extends BaseComponent<string, DataValue> = never> {
    /** The document after the change (a plain snapshot) */
    document: Document<C>;
    /** Usages of each custom binding in that document: binding type → binding id → ids of the components that use it. Same type as `getCustomBindingUsages()` */
    customBindingUsages: CustomBindingUsages;
}

export interface ScribeProps<C extends BaseComponent<string, DataValue> = never> {
    id?: string;
    class?: string;
    style?: string;
    mode?: ScribeMode;
    /** Initial document value. Changes made in the document while in edit mode will be notified via the `ondocumentchange` event (see `DocumentChangeDetail`). */
    document: Document<C>;
    bindings?: Record<string, BindingsDefinition>;
    /** Components of the host, added to the default ones. Scribe adds the defaults in the current `lang`, so do not spread `defaultRegistry` here: it is in English and would replace them */
    registry?: Partial<ComponentRegistry<C>>;
    customBindings?: Record<string, CustomBinding>;
    ondocumentchange?: (event: CustomEvent<DocumentChangeDetail<C>>) => void;
    onbindingchange?: (event: CustomEvent<BindingChangeEventDetail>) => void;
    /** Current language / locale for the interface ('en' or 'es'). Defaults to 'en'. */
    lang?: 'en' | 'es';
    /** Whether to display the built-in floating variables/bindings panel in edit mode. Defaults to true. */
    showBindingsPanel?: boolean;
    /** Whether to display the built-in top toolbar (the ribbon) in edit mode. Defaults to true. Set it to false to place a `<scribe-top-toolbar>` elsewhere. */
    showTopToolbar?: boolean;
    /** Whether to display the button that prints the document to the console in edit mode. Defaults to false. */
    showPrintButton?: boolean;
    /** Whether to display the document title, in view and edit mode. Defaults to true. When false the title is neither shown nor editable, but it stays in the document. */
    showTitle?: boolean;
}

export interface CustomBindingSubscribable {
    value: PrimitiveValue | CollectionValue;
    /** Subscribes to value changes and returns an unsubscribe function */
    subscribe: (update: (newValue: PrimitiveValue | CollectionValue) => void) => () => void;
}

export interface CustomBinding {
    type: string;
    name: string;
    /** Optional description displayed in value selectors and cards */
    description?: string;
    /** Returns the available ids and their labels for the editor */
    getAvailableIds: () => { id: string; label: string; type: string }[];
    /** Returns the static value or a subscribable value object */
    getData: (id: string) => Promise<PrimitiveValue | CollectionValue> | CustomBindingSubscribable;
    /**
     * Draws the content of each row of this binding in the value selector, instead of the default one (type icon, title, value preview and type).
     * Scribe keeps the row itself: the button, its selection, the disabled state, the focus, the keyboard and the search,
     * and by default its frame too (border, background, padding, check and Incompatible pill). See `bareItems` to draw the frame yourself.
     *
     * The content is drawn under `[data-scribe-host]`, which is excluded from the tag resets of Scribe (span fonts, `border-color`,
     * the margins, fonts and colours of p, headings, a, button, input...). So the host's own CSS applies as written, including the layered
     * utilities of Tailwind v4 (an unlayered rule beats a layered one whatever its specificity). The content inherits the font and colour of
     * the row, and the browser's default margins are the host's to reset
     */
    renderItem?: BindingItemRenderer;
    /**
     * Scribe draws no frame around the rows of this binding: no border, background, padding, check or Incompatible pill.
     * The content of `renderItem` draws them from `isSelected` and `isDisabled`. The button stays Scribe's (selection, `aria-pressed`,
     * disabled, keyboard, search, focus ring, tooltip). It only has effect together with `renderItem`.
     */
    bareItems?: boolean;
    /**
     * Replaces the list of ids (and its search) in the value selector with a picker drawn by the host. The selector then shows the chosen
     * item (drawn with `renderItem` when there is one) and a button that opens the picker in a large area of the dialog. The host calls
     * `select(id)` when the user chooses one, and Scribe goes back to the summary with it as the pending choice (applied with "Apply",
     * discarded with "Cancel"). If the renderer throws while mounting, the list is shown instead.
     *
     * The picker is drawn under `[data-scribe-host]` (excluded from the tag resets of Scribe, like `renderItem`) in a box with a defined
     * width and height and its own scroll, so a big sheet does not need its own container. Unlike a row, it is not inside a Scribe button:
     * it may hold buttons and links, and the keyboard handling and accessibility of what it draws are the host's.
     */
    renderPicker?: BindingPickerRenderer;
}

/** What Scribe tells the picker of a custom binding. It is plain data and functions: nothing here is a Svelte value or a store */
export interface BindingPickerProps {
    /** Key of the custom binding the picker belongs to */
    bindingType: string;
    /** Id currently chosen (pending, not applied yet), or null */
    selectedId: string | null;
    /** Whether an item type can be chosen for the component being edited (the rule that disables the rows of the list) */
    isTypeAccepted: (type: string) => boolean;
    /** The host calls it with the chosen id. Scribe ignores an id that `getAvailableIds` does not return or whose type is not accepted, and the picker stays open */
    select: (id: string) => void;
    /** The host calls it to leave the picker without choosing */
    cancel: () => void;
    lang: 'en' | 'es';
}

/** What a picker hands back to Scribe: how to give it the new props and how to clean up. Both are optional */
export interface BindingPickerRendererHandle {
    update?: (props: BindingPickerProps) => void;
    destroy?: () => void;
}

/**
 * Draws the picker into `node` and returns how to update and clean it up. It does not depend on any framework, like `BindingItemRenderer`.
 * `update` runs when the selection or the language change, and `destroy` when the picker is left. If the renderer throws, the list is shown instead
 */
export type BindingPickerRenderer = (node: HTMLElement, props: BindingPickerProps) => BindingPickerRendererHandle | void;

/** What Scribe tells the renderer of a row of a custom binding. It is plain data: nothing here is a Svelte value or a store */
export interface BindingItemProps {
    /** Id of the item, as returned by `getAvailableIds` */
    id: string;
    /** Label of the item, which is its id when `getAvailableIds` gives none */
    label: string;
    /** Type of the value of the item, as returned by `getAvailableIds` */
    type: string;
    /** Key of the custom binding the item belongs to */
    bindingType: string;
    /** The value of the item once loaded. Undefined while it loads, or when it could not be loaded */
    value: PrimitiveValue | CollectionValue | undefined;
    /** The value as text, which is what the default row shows. Empty while it loads */
    preview: string;
    isLoading: boolean;
    /** The component that is being edited does not support the type of the item, so the row cannot be chosen */
    isDisabled: boolean;
    isSelected: boolean;
}

/** What a renderer hands back to Scribe: how to give it the new props of the row and how to clean up. Both are optional */
export interface BindingItemRendererHandle {
    update?: (props: BindingItemProps) => void;
    destroy?: () => void;
}

/**
 * Draws the content of a row into `node` and returns how to update and clean it up. It does not depend on any framework: with React it is
 * `createRoot(node)` and `root.render` (in `update` too) and `root.unmount` in `destroy`. `update` runs again when the value loads or the
 * selection changes. The row is a button, so the content must not hold buttons or links. If the renderer throws, the row falls back to the default content
 */
export type BindingItemRenderer = (node: HTMLElement, props: BindingItemProps) => BindingItemRendererHandle | void;

/** 
 * The type of update that occurred. 
 * onchange: The value has updated but the user has not finished interacting with the input.
 * onblur: The user has finished interacting with the input and the value is finalized.
 */
export type UpdateType = 'onchange' | 'onblur';

/** A new binding definition has been created */
export interface BindingDefinitionCreate {
    type: 'binding_create';
    id: string;
    definition: BindingsDefinition;
}

/** A binding definition has been updated, most likely its initial value */
export interface BindingDefinitionUpdate {
    type: 'binding_update';
    updateType: UpdateType;
    id: string;
    definition: BindingsDefinition;
}

/** A binding definition has been deleted */
export interface BindingDefinitionDelete {
    type: 'binding_delete';
    id: string;
}

/** A custom binding value has been updated */
export interface CustomBindingValueUpdate {
    type: 'value_update';
    updateType: UpdateType;
    bindingType: string;
    id: string;
    value: PrimitiveValue | CollectionValue;
}

export type BindingChangeEventDetail =
    | CustomBindingValueUpdate
    | BindingDefinitionUpdate
    | BindingDefinitionCreate
    | BindingDefinitionDelete;
