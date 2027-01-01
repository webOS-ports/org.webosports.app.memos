/**
	Editor for a single memo.

	The panel is bound to a Memo instance rather than to raw strings, so colours
	are symbolic names, the title falls back to the derived one, and every edit
	reports whether it actually changed anything (which keeps the app from
	writing to db8 on every keystroke that made no difference).
*/

enyo.kind({
	name: "ContentPanel",
	layoutKind: "FittableRowsLayout",

	events: {
		//* Sent after the memo has been edited; inEvent.memo is the memo.
		onMemoEdited: "",
		//* Sent when the user asks to delete; the owner confirms first.
		onDeleteRequested: "",
		//* Sent when the user taps or pulls the grabber to get back to the list.
		onListRequested: ""
	},

	published: {
		memo: null
	},

	components: [
		{name: "Topbar", kind: "onyx.Toolbar", components: [
			{kind: "onyx.InputDecorator", classes: "title-decorator", components: [
				{name: "TitleInput", kind: "onyx.Input", oninput: "titleEdited", onblur: "titleCommitted"}
			]},
			{name: "DeleteButton", kind: "onyx.IconButton", src: "assets/icon-trash.png",
				classes: "topbar-button", ontap: "deleteTapped"},
			{name: "SendButton", kind: "onyx.IconButton", src: "assets/icon-email.png",
				classes: "topbar-button", ontap: "sendTapped"}
		]},
		{name: "ContentScroller", kind: "Scroller", horizontal: "hidden", fit: true, touch: true,
			classes: "memo-body", components: [
				{name: "MemoText", kind: "RichText", classes: "memo-text", oninput: "textEdited",
					handlers: {ondragstart: ""}}
			]},
		{kind: "onyx.Toolbar", components: [
			{name: "Grabber", kind: "onyx.Grabber", ontap: "grabberTapped", ondragstart: "grabberPulled"},
			{name: "ColourPicker", kind: "ColourPicker", classes: "colour-picker-bar",
				onColourChanged: "colourEdited"}
		]}
	],

	create: function() {
		this.inherited(arguments);
		this.$.TitleInput.setPlaceholder($L("Title..."));
	},

	//* The way back to the list without a back button, when the memo covers it:
	//* on a narrow screen always, on a wide one after it was dragged over the
	//* list or turned while a memo was open.
	grabberTapped: function() {
		this.doListRequested();
		return true;
	},

	//* The panels cannot be dragged on a narrow screen, so a pull goes back at
	//* once. On a wide one it drags the panel, as before.
	grabberPulled: function() {
		if (!enyo.Panels.isScreenNarrow()) {
			return false;
		}
		this.doListRequested();
		return true;
	},

	//* Loads a memo into the editor.
	memoChanged: function() {
		if (!this.memo) {
			return;
		}
		this.showTitle(this.memo.getTitle());
		// The display form: html-escaped, newlines as <br/>, and URLs turned into
		// links by the system text indexer. Memo.sanitize() reverses it on the way
		// back out, the same round trip com.palm.app.notes does.
		this.$.MemoText.setValue(this.memo.getDisplayText());
		this.applyColour(this.memo.getColour());
		// Keep the swatch in step with the memo. Without this the picker kept
		// whatever the previous panel had selected.
		this.$.ColourPicker.setColour(this.memo.getColour());
	},

	applyColour: function(inColour) {
		var css = Memo.cssColours[Memo.normaliseColour(inColour)];
		this.$.ContentScroller.applyStyle("background-color", css);
	},

	//* Moves focus into the body, for a memo the user just created.
	focusBody: function() {
		if (this.$.MemoText.hasNode()) {
			this.$.MemoText.focus();
		}
	},

	/**
		Pulls the current control values into the memo. Returns true if anything
		changed. Called on every edit and again before saving, so a save triggered
		by the window closing still captures the last keystroke.
	*/
	commit: function() {
		if (!this.memo) {
			return false;
		}
		var changed = this.memo.setText(this.bodyText());
		// Only a title the user typed is a title of their own. The field also
		// shows the one derived from the body; writing that back would pin it, so
		// the title no longer followed the body and a memo with all its text
		// deleted was kept, under the title it once had.
		var title = this.$.TitleInput.getValue();
		if (title !== this.shownTitle) {
			this.shownTitle = title;
			changed = this.memo.setTitle(title) || changed;
		}
		// A derived title follows the body; show it, but not under the user's
		// fingers while they are in the field.
		if (this.memo.isTitleAuto() && !this.$.TitleInput.hasFocus()) {
			this.showTitle(this.memo.getTitle());
		}
		return changed;
	},

	//* Puts a title in the field that is ours, not typed; see commit().
	showTitle: function(inTitle) {
		this.shownTitle = inTitle;
		if (this.$.TitleInput.getValue() !== inTitle) {
			this.$.TitleInput.setValue(inTitle);
		}
	},

	/**
		The body as it is on the screen. enyo.RichText updates its value on keyup,
		which comes after the input event that reports the edit, so getValue()
		would be one step behind. A keyboard that withdraws and re-inserts the
		word being composed, as LuneOS does on a back key, then left it empty and
		the memo was dropped.
	*/
	bodyText: function() {
		var node = this.$.MemoText.hasNode();
		return node ? node.innerHTML : this.$.MemoText.getValue();
	},

	titleEdited: function() {
		this.reportEdit();
		return true;
	},

	titleCommitted: function() {
		// An emptied title falls back to the derived one; show that immediately
		// rather than leaving the field blank.
		if (this.memo && !enyo.trim(this.$.TitleInput.getValue())) {
			this.showTitle(this.memo.getTitle());
		}
		return true;
	},

	textEdited: function() {
		this.reportEdit();
		return true;
	},

	colourEdited: function(inSender, inEvent) {
		if (!this.memo) {
			return true;
		}
		this.memo.setColour(inEvent.colour);
		this.applyColour(inEvent.colour);
		this.reportEdit();
		return true;
	},

	reportEdit: function() {
		this.commit();
		this.doMemoEdited({memo: this.memo});
	},

	deleteTapped: function() {
		this.doDeleteRequested({memo: this.memo});
		return true;
	},

	sendTapped: function() {
		if (!this.memo) {
			return true;
		}
		this.commit();
		AppManager.sendMemo(this.memo);
		return true;
	}
});
