// shared/persistence/schema.ts
function isRecord(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isEnvelope(value) {
	return isRecord(value) && typeof value.version === "number" && Number.isSafeInteger(value.version) && value.version >= 1 && "data" in value;
}
function decodeProgress(value, schema) {
	if (!isEnvelope(value)) throw new Error("Invalid save envelope.");
	if (value.version > schema.version) throw new Error("Unsupported save version. Progress has been preserved.");
	let data = value.data;
	for (let version = value.version; version < schema.version; version++) {
		const migrate = schema.migrations?.[version];
		if (!migrate) throw new Error("Missing save migration from version " + version);
		data = migrate(data);
	}
	if (!schema.valid(data)) throw new Error("Invalid saved game data.");
	return data;
}
// shared/arcade-saves/provider.ts
function saveKey(gameId) {
	if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(gameId)) throw new Error("Invalid arcade game ID.");
	return "aumora:save:v1:" + gameId;
}
function nonce() {
	return Array.from(crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
}
var LocalStorageProvider = class {
	storage;
	constructor(storage = () => window.localStorage) {
		this.storage = storage;
	}
	snapshot(gameId) {
		const storage = this.storage();
		const raw = storage.getItem(saveKey(gameId));
		const legacy = raw === null;
		const bytes = raw ?? storage.getItem("aumora:" + gameId);
		if (bytes === null) return {
			revision: null,
			updatedAt: null,
			legacy: false,
			progress: null
		};
		const damaged = () => ({
			revision: (legacy ? "legacy:" : "protected:") + bytes,
			updatedAt: null,
			legacy,
			progress: null,
			issue: "Invalid or unsupported arcade record. Original preserved."
		});
		let record;
		try {
			record = JSON.parse(bytes);
		} catch {
			return damaged();
		}
		if (legacy) return isEnvelope(record) ? {
			revision: "legacy:" + bytes,
			updatedAt: null,
			legacy,
			progress: record
		} : damaged();
		if (!isRecord(record) || record.format !== 1 || record.gameId !== gameId || typeof record.revision !== "string" || !/^[0-9a-f]{32}$/.test(record.revision) || typeof record.updatedAt !== "string" || !Number.isFinite(Date.parse(record.updatedAt)) || (record.deleted === true ? "data" in record || "version" in record : !isEnvelope(record) || "deleted" in record)) return damaged();
		return {
			revision: record.revision,
			updatedAt: record.updatedAt,
			legacy: false,
			progress: isEnvelope(record) ? {
				version: record.version,
				data: record.data
			} : null
		};
	}
	async read(gameId) {
		return this.snapshot(gameId);
	}
	async exists(gameId) {
		const snapshot = this.snapshot(gameId);
		return !!snapshot.issue || snapshot.progress !== null;
	}
	async write(gameId, expected, progress) {
		const key = saveKey(gameId);
		if (progress !== null && !isEnvelope(progress)) throw new Error("Invalid save envelope.");
		const commit = () => {
			const current = this.snapshot(gameId);
			if (current.revision !== expected) throw new Error("Progress changed in another session. Reload before saving.");
			if (current.issue && progress !== null) throw new Error(current.issue);
			const revision = nonce();
			const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
			const record = {
				format: 1,
				gameId,
				revision,
				updatedAt,
				...progress ? {
					version: progress.version,
					data: progress.data
				} : { deleted: true }
			};
			this.storage().setItem(key, JSON.stringify(record));
			return {
				revision,
				updatedAt
			};
		};
		const locks = globalThis.navigator?.locks;
		return locks ? locks.request(key, async () => commit()) : commit();
	}
};
// shared/arcade-saves/protocol.ts
var protocol = "aumora:arcade-saves:1";
// shared/arcade-saves/client.ts
async function connect(gameId) {
	const local = new LocalStorageProvider();
	if (window.parent === window) return local;
	const origin = location.origin;
	try {
		if (parent.location.origin !== origin) return local;
	} catch {
		return local;
	}
	let session = "";
	function request(op, fields = {}) {
		const id = nonce();
		return new Promise((resolve, reject) => {
			const finish = () => {
				window.removeEventListener("message", receive);
				clearTimeout(timer);
			};
			const receive = (event) => {
				const reply = event.data;
				if (event.origin !== origin || event.source !== window.parent || !isRecord(reply) || reply.protocol !== "aumora:arcade-saves:1" || reply.id !== id || reply.op !== "RESULT" || reply.gameId !== gameId || op !== "READY" && reply.session !== session) return;
				finish();
				if (typeof reply.error === "string") reject(new Error(reply.error));
				else resolve(reply.result);
			};
			const timer = setTimeout(() => {
				finish();
				reject(/* @__PURE__ */ new Error("Arcade save request timed out."));
			}, op === "READY" ? 800 : 5e3);
			window.addEventListener("message", receive);
			try {
				window.parent.postMessage({
					protocol,
					gameId,
					op,
					id,
					session,
					...fields
				}, origin);
			} catch (error) {
				finish();
				reject(error);
			}
		});
	}
	try {
		session = await request("READY");
	} catch {
		return local;
	}
	return {
		read: () => request("LOAD"),
		exists: () => request("EXISTS"),
		write: (_game, expected, progress) => request(progress ? "SAVE" : "DELETE", {
			expected,
			progress
		})
	};
}
// shared/arcade-saves/index.ts
var GameSaves = class {
	gameId;
	schema;
	provider;
	connection;
	revision;
	lastJSON;
	tail = Promise.resolve();
	warning = null;
	constructor(gameId, schema, provider) {
		this.gameId = gameId;
		this.schema = schema;
		this.provider = provider;
		saveKey(gameId);
		if (!Number.isSafeInteger(schema.version) || schema.version < 1) throw new Error("Invalid game schema version.");
	}
	storage() {
		return this.connection ??= this.provider ? Promise.resolve(this.provider) : connect(this.gameId);
	}
	ordered(action) {
		const result = this.tail.then(action);
		this.tail = result.catch(() => {});
		return result;
	}
	async read(retryAdoption = true) {
		this.revision = void 0;
		this.lastJSON = void 0;
		this.warning = null;
		const storage = await this.storage();
		const snapshot = await storage.read(this.gameId);
		if (snapshot.issue) throw new Error(snapshot.issue);
		if (!snapshot.progress) {
			this.revision = snapshot.revision;
			return null;
		}
		const data = decodeProgress(snapshot.progress, this.schema);
		const serialized = JSON.stringify(data);
		this.revision = snapshot.revision;
		if (snapshot.legacy || snapshot.progress.version !== this.schema.version) try {
			const receipt = await storage.write(this.gameId, snapshot.revision, {
				version: this.schema.version,
				data
			});
			this.revision = receipt.revision;
		} catch (error) {
			if (retryAdoption) {
				const latest = await storage.read(this.gameId).catch(() => null);
				if (latest && latest.revision !== snapshot.revision) return this.read(false);
			}
			this.warning = error;
			return data;
		}
		this.lastJSON = serialized;
		return data;
	}
	load() {
		return this.ordered(() => this.read());
	}
	exists() {
		return this.ordered(async () => (await this.storage()).exists(this.gameId));
	}
	async commit(json) {
		if (this.revision === void 0) throw new Error("Load progress successfully before saving.");
		if (this.lastJSON === json) return;
		const receipt = await (await this.storage()).write(this.gameId, this.revision, {
			version: this.schema.version,
			data: JSON.parse(json)
		});
		this.revision = receipt.revision;
		this.lastJSON = json;
		this.warning = null;
	}
	async save(data) {
		const json = JSON.stringify(data);
		if (!json || !this.schema.valid(JSON.parse(json))) throw new Error("Invalid saved game data.");
		return this.ordered(() => this.commit(json));
	}
	delete() {
		return this.ordered(async () => {
			const storage = await this.storage();
			const current = await storage.read(this.gameId);
			if (this.revision !== void 0 && this.revision !== current.revision) throw new Error("Progress changed in another session. Reload before deleting.");
			if (current.progress || current.issue) this.revision = (await storage.write(this.gameId, current.revision, null)).revision;
			else this.revision = current.revision;
			this.lastJSON = void 0;
			this.warning = null;
		});
	}
	exportJSON() {
		return this.ordered(async () => {
			const current = await (await this.storage()).read(this.gameId);
			if (current.issue) throw new Error(current.issue);
			if (!current.progress) return null;
			const data = decodeProgress(current.progress, this.schema);
			return JSON.stringify({
				format: 1,
				gameId: this.gameId,
				version: this.schema.version,
				updatedAt: current.updatedAt,
				data
			});
		});
	}
	importJSON(json) {
		return this.ordered(async () => {
			const input = JSON.parse(json);
			if (!isRecord(input) || input.format !== 1 || input.gameId !== this.gameId) throw new Error("Backup does not match this game or format.");
			const data = decodeProgress(input, this.schema);
			if (this.revision === void 0) await this.read();
			await this.commit(JSON.stringify(data));
		});
	}
};
var basicSchema = {
	version: 1,
	valid: (value) => value !== null && value !== void 0
};
function forGame(gameId, schema = basicSchema, provider) {
	return new GameSaves(gameId, schema, provider);
}
var ArcadeSaves = { forGame };
// shared/persistence/index.ts
/** Keeps games playable with defaults and protects progress after unsuccessful loads. */
var SaveStore = class {
	defaults;
	valid;
	writable = false;
	tail = Promise.resolve();
	current;
	channel;
	error = null;
	constructor(backend, version, defaults, valid, migrations = {}) {
		this.defaults = defaults;
		this.valid = valid;
		this.current = defaults();
		const schema = {
			version,
			valid,
			migrations
		};
		let sdkWrites = Promise.resolve();
		this.channel = "forSchema" in backend ? backend.forSchema(schema) : {
			load: async () => {
				const raw = await backend.load();
				return raw === null ? null : decodeProgress(JSON.parse(raw), schema);
			},
			save: (data) => {
				const raw = JSON.stringify({
					version,
					data
				});
				const next = sdkWrites.then(() => backend.save(raw));
				sdkWrites = next.catch(() => {});
				return next;
			}
		};
	}
	get canSave() {
		return this.writable;
	}
	get data() {
		return this.current;
	}
	async load() {
		this.writable = false;
		await this.tail;
		try {
			this.current = await this.channel.load() ?? this.defaults();
			this.writable = true;
			this.error = this.channel.warning ?? null;
		} catch (error) {
			this.error = error;
			this.current = this.defaults();
		}
		return this.current;
	}
	async save(data) {
		if (!this.writable) throw new Error("Save disabled: load has not succeeded.");
		if (!this.valid(data)) throw new Error("Invalid save data.");
		this.current = structuredClone(data);
		const next = this.channel.save(data);
		this.tail = next.catch((error) => {
			this.error = error;
		});
		await next;
		this.error = null;
	}
	async flush() {
		await this.tail;
	}
};
// shared/arcade-saves/host.ts
/** Bind only the iframe created for the selected registry entry. Call before inserting it. */
function attachSaveHost(frame, gameId, makeProvider = (active) => new LocalStorageProvider(() => {
	if (!active()) throw new Error("The game frame has closed.");
	return window.localStorage;
})) {
	saveKey(gameId);
	const origin = location.origin;
	const path = "/games/" + gameId + "/";
	let bound = null;
	let session = "";
	let provider;
	let closed = false;
	const current = (doc) => !closed && frame.isConnected && frame.contentDocument === doc && doc.location.origin === origin && [path, path + "index.html"].includes(doc.location.pathname);
	async function receive(event) {
		const source = frame.contentWindow;
		const msg = event.data;
		if (event.origin !== origin || !source || event.source !== source || !isRecord(msg) || msg.protocol !== "aumora:arcade-saves:1" || msg.gameId !== gameId || typeof msg.id !== "string" || !/^[0-9a-f]{32}$/.test(msg.id)) return;
		const doc = frame.contentDocument;
		if (!doc || !current(doc)) return;
		if (msg.op === "READY" && doc !== bound) {
			bound = doc;
			session = nonce();
			provider = makeProvider(() => current(doc));
		}
		if (bound !== doc || msg.op !== "READY" && msg.session !== session) return;
		const base = {
			protocol,
			gameId,
			id: msg.id,
			op: "RESULT",
			session
		};
		try {
			let result;
			switch (msg.op) {
				case "READY":
					result = session;
					break;
				case "LOAD":
					result = await provider.read(gameId);
					break;
				case "EXISTS":
					result = await provider.exists(gameId);
					break;
				case "DELETE":
				case "SAVE": {
					if (msg.expected !== null && typeof msg.expected !== "string") throw new Error("Invalid save revision.");
					const progress = msg.op === "DELETE" ? null : msg.progress;
					if (progress !== null && !isEnvelope(progress) || msg.op === "SAVE" && progress === null) throw new Error("Invalid save envelope.");
					result = await provider.write(gameId, msg.expected, progress);
					break;
				}
				default: return;
			}
			if (current(doc)) source.postMessage({
				...base,
				result
			}, origin);
		} catch (error) {
			if (current(doc)) source.postMessage({
				...base,
				error: error instanceof Error ? error.message : "Storage unavailable."
			}, origin);
		}
	}
	window.addEventListener("message", receive);
	return () => {
		closed = true;
		window.removeEventListener("message", receive);
	};
}
export { ArcadeSaves, LocalStorageProvider, SaveStore, attachSaveHost };
