<template>
	<private-view title="Табель баллов">
		<template #headline>
			{{ activeSeason ? `Сезон: ${activeSeason.name}` : 'Выберите или создайте сезон' }}
		</template>

		<div class="calendar-wrapper">
			<div class="toolbar-controls">
				<v-select
					:model-value="selectedSeasonId"
					:items="seasonOptions"
					placeholder="Выбрать сезон"
					class="season-select"
					@update:model-value="selectedSeasonId = $event"
				/>

				<div class="toolbar-buttons">
					<v-button secondary small @click="newSeasonModal = true">
						<v-icon name="add" small />
						<span>Новый сезон</span>
					</v-button>

					<v-button
						v-if="activeSeason"
						small
						@click="newMeetingModal = true"
					>
						<v-icon name="event" small />
						<span>Добавить сбор</span>
					</v-button>
				</div>
			</div>

			<div v-if="errorMessage" class="error-banner">
				<b>Ошибка загрузки данных:</b> {{ errorMessage }}
			</div>

			<div v-if="loading" class="loader-box">
				<v-progress-circular indeterminate />
			</div>

			<div v-else-if="!activeSeason" class="empty-state">
				Нет созданных сезонов. Нажмите <b>«Новый сезон»</b> (например, <i>2026–2027</i>).
			</div>

			<div v-else class="table-scroll">
				<table class="pb-table">
					<thead>
						<tr>
							<th rowspan="2" class="sticky-col name-col">Отряд / Звено / Участник</th>
							<th rowspan="2" class="sticky-col total-col">Итого</th>
							<th
								v-for="m in meetings"
								:key="m.id"
								colspan="6"
								class="meeting-group-header"
							>
								Сбор {{ formatDate(m.date) }}
							</th>
						</tr>
						<tr>
							<template v-for="m in meetings" :key="'sub-' + m.id">
								<th class="sub-th sum-th">За сбор</th>
								<th class="sub-th" title="1 в начале, 1 в конце">Посещ.</th>
								<th class="sub-th" title="Максимум 6 за сбор">Пункты</th>
								<th class="sub-th">Звено</th>
								<th class="sub-th penalty-th">Штрафы</th>
								<th class="sub-th bonus-th">Бонус</th>
							</template>
						</tr>
					</thead>

					<tbody>
						<template v-for="troop in groupedByTroops" :key="troop.id">
							<!-- Строка-заголовок отряда + победитель внутри этого отряда -->
							<tr class="troop-row">
								<td class="sticky-col name-col troop-title">
									<div>Отряд «{{ troop.name }}»</div>
									<div v-if="troop.leader" class="troop-leader-sub">
										<v-icon name="emoji_events" x-small class="trophy-icon" />
										<span>Лидер: <b>{{ troop.leader.name }}</b> ({{ troop.leader.total }})</span>
									</div>
								</td>
								<td class="sticky-col total-col troop-total">
									{{ getTroopSeasonTotal(troop) }}
								</td>
								<template v-for="m in meetings" :key="'tr-' + troop.id + '-' + m.id">
									<td colspan="6" class="troop-meeting-sum">
										Итого по отряду за сбор: <b>{{ getTroopMeetingTotal(troop, m.id) }}</b>
									</td>
								</template>
							</tr>

							<!-- Звенья внутри отряда -->
							<template v-for="group in troop.elements" :key="group.id">
								<tr :class="['squad-row', { 'is-leader-row': troop.leader && troop.leader.id === group.id }]">
									<td class="sticky-col name-col squad-title">
										<div class="squad-title-wrap">
											<span>Звено «{{ group.name }}» ({{ group.scouts.length }})</span>
											<span v-if="troop.leader && troop.leader.id === group.id" class="leader-pill">
												Лидер отряда
											</span>
										</div>
									</td>
									<td class="sticky-col total-col squad-total">
										{{ getSquadSeasonTotal(group.scouts) }}
									</td>
									<template v-for="m in meetings" :key="'sq-' + group.id + '-' + m.id">
										<td colspan="6" class="squad-meeting-sum">
											Сумма звена: <b>{{ getSquadMeetingTotal(group.scouts, m.id) }}</b>
										</td>
									</template>
								</tr>

								<!-- Участники внутри звена -->
								<tr v-for="scout in group.scouts" :key="scout.id" class="scout-row">
									<td class="sticky-col name-col">
										<div class="scout-name" :title="scout.full_name">{{ scout.full_name }}</div>
										<div class="scout-sub">{{ scout.forest_name || ' ' }}</div>
									</td>
									<td class="sticky-col total-col">
										<span class="total-badge">{{ getScoutSeasonTotal(scout.id) }}</span>
									</td>

									<template v-for="m in meetings" :key="'sc-' + scout.id + '-' + m.id">
										<td
											:class="['cell-val sum-cell clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getScoutMeetingTotal(scout.id, m.id) }}
										</td>
										<td
											:class="['cell-val clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getRecord(scout.id, m.id)?.attendance || '' }}
										</td>
										<td
											:class="['cell-val clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getRecord(scout.id, m.id)?.tests || '' }}
										</td>
										<td
											:class="['cell-val clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getRecord(scout.id, m.id)?.squad_pts || '' }}
										</td>
										<td
											:class="['cell-val penalty-cell clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getRecord(scout.id, m.id)?.penalties ? `-${getRecord(scout.id, m.id)?.penalties}` : '' }}
										</td>
										<td
											:class="['cell-val bonus-cell clickable', { 'is-week-hovered': isWeekHovered(scout.id, m.id) }]"
											@mouseenter="setHoveredWeek(scout.id, m.id)"
											@mouseleave="clearHoveredWeek"
											@click="openScoreModal(scout, m)"
										>
											{{ getRecord(scout.id, m.id)?.bonus ? `+${getRecord(scout.id, m.id)?.bonus}` : '' }}
										</td>
									</template>
								</tr>
							</template>
						</template>
					</tbody>
				</table>
			</div>
		</div>

		<!-- Окно выставления баллов за сбор -->
		<v-dialog :model-value="scoreModalOpen" @update:model-value="scoreModalOpen = $event" @esc="scoreModalOpen = false">
			<v-card v-if="activeScout && activeMeeting" class="modal-card">
				<v-card-title>
					{{ activeScout.full_name }} — Сбор {{ formatDate(activeMeeting.date) }}
				</v-card-title>
				<v-card-text>
					<div class="form-grid">
						<div class="form-row">
							<label>Посещение (1 в начале, 1 в конце):</label>
							<v-input :model-value="form.attendance" type="number" @update:model-value="form.attendance = Number($event)" />
						</div>
						<div class="form-row">
							<label>Сдача / приёмка пунктов (макс. 6):</label>
							<v-input :model-value="form.tests" type="number" @update:model-value="form.tests = Number($event)" />
						</div>
						<div class="form-row">
							<label>Баллы за сбор всего звена:</label>
							<v-input :model-value="form.squad_pts" type="number" @update:model-value="form.squad_pts = Number($event)" />
						</div>
						<div class="form-row">
							<label>Штрафы за гаджеты (вычитаются):</label>
							<v-input :model-value="form.penalties" type="number" @update:model-value="form.penalties = Number($event)" />
						</div>
						<div class="form-row">
							<label>Бонус от руководителя:</label>
							<v-input :model-value="form.bonus" type="number" @update:model-value="form.bonus = Number($event)" />
						</div>
					</div>
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="scoreModalOpen = false">Отмена</v-button>
					<v-button :loading="saving" @click="saveScore">
						Сохранить
					</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- Окно создания нового сезона -->
		<v-dialog :model-value="newSeasonModal" @update:model-value="newSeasonModal = $event" @esc="newSeasonModal = false">
			<v-card class="modal-card">
				<v-card-title>Создать новый сезон</v-card-title>
				<v-card-text>
					<v-input :model-value="newSeasonName" placeholder="Например: 2026–2027" @update:model-value="newSeasonName = $event" />
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="newSeasonModal = false">Отмена</v-button>
					<v-button :loading="saving" @click="createSeason">Создать</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>

		<!-- Окно добавления нового сбора -->
		<v-dialog :model-value="newMeetingModal" @update:model-value="newMeetingModal = $event" @esc="newMeetingModal = false">
			<v-card class="modal-card">
				<v-card-title>Добавить сбор в сезон {{ activeSeason?.name }}</v-card-title>
				<v-card-text>
					<v-input :model-value="newMeetingDate" type="date" @update:model-value="newMeetingDate = $event" />
				</v-card-text>
				<v-card-actions>
					<v-button secondary @click="newMeetingModal = false">Отмена</v-button>
					<v-button :loading="saving" @click="createMeeting">Добавить</v-button>
				</v-card-actions>
			</v-card>
		</v-dialog>
	</private-view>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useApi } from '@directus/extensions-sdk';

const api = useApi();

const loading = ref(true);
const saving = ref(false);
const errorMessage = ref<string | null>(null);

const seasons = ref<any[]>([]);
const selectedSeasonId = ref<number | null>(null);
const meetings = ref<any[]>([]);
const squads = ref<any[]>([]);
const elements = ref<any[]>([]);
const scouts = ref<any[]>([]);
const scores = ref<any[]>([]);

const hoveredWeek = ref<{ scoutId: number; meetingId: number } | null>(null);

function setHoveredWeek(scoutId: number, meetingId: number) {
	hoveredWeek.value = { scoutId, meetingId };
}
function clearHoveredWeek() {
	hoveredWeek.value = null;
}
function isWeekHovered(scoutId: number, meetingId: number) {
	return hoveredWeek.value?.scoutId === scoutId && hoveredWeek.value?.meetingId === meetingId;
}

const scoreModalOpen = ref(false);
const activeScout = ref<any>(null);
const activeMeeting = ref<any>(null);
const form = ref({
	id: null as number | null,
	attendance: 0,
	tests: 0,
	squad_pts: 0,
	penalties: 0,
	bonus: 0,
});

const newSeasonModal = ref(false);
const newSeasonName = ref('');
const newMeetingModal = ref(false);
const newMeetingDate = ref(new Date().toISOString().slice(0, 10));

const activeSeason = computed(() =>
	seasons.value.find((s) => s.id === selectedSeasonId.value) || null
);

const seasonOptions = computed(() =>
	seasons.value.map((s) => ({
		text: s.name,
		value: s.id,
	}))
);

// Группировка по звеньям
const allElementGroups = computed(() => {
	const groups = elements.value.map((el) => ({
		id: el.id,
		name: el.name,
		squad: el.squad,
		scouts: scouts.value.filter((s) => s.element === el.id),
	}));

	const withoutSquad = scouts.value.filter((s) => !s.element);
	if (withoutSquad.length > 0) {
		groups.push({ id: 0, name: 'Без звена', squad: null, scouts: withoutSquad });
	}
	return groups.filter((g) => g.scouts.length > 0);
});

// Подсчёт лидирующего звена строго внутри конкретного отряда
function findLeaderInElements(troopElements: any[]) {
	let best: { id: number; name: string; total: number } | null = null;
	for (const el of troopElements) {
		if (el.id === 0) continue;
		const total = getSquadSeasonTotal(el.scouts);
		if (total > 0 && (!best || total > best.total)) {
			best = { id: el.id, name: el.name, total };
		}
	}
	return best;
}

// Иерархическая группировка: Отряды -> Звенья -> Участники
const groupedByTroops = computed(() => {
	const result = squads.value.map((sq) => {
		const troopElements = allElementGroups.value.filter((el) => el.squad === sq.id);
		return {
			id: sq.id,
			name: sq.name,
			elements: troopElements,
			leader: findLeaderInElements(troopElements),
		};
	});

	const unassignedElements = allElementGroups.value.filter((el) => !el.squad);
	if (unassignedElements.length > 0) {
		result.push({
			id: 0,
			name: 'Без отряда',
			elements: unassignedElements,
			leader: findLeaderInElements(unassignedElements),
		});
	}
	return result.filter((t) => t.elements.length > 0);
});

function formatDate(dateStr: string) {
	if (!dateStr) return '';
	const [y, m, d] = dateStr.split('-');
	return `${d}.${m}.${y}`;
}

function extractError(err: any): string {
	return (
		err?.response?.data?.errors?.[0]?.message ||
		err?.message ||
		'Неизвестная ошибка API'
	);
}

async function loadInitialData() {
	loading.value = true;
	errorMessage.value = null;
	try {
		const [seasonsRes, squadsRes, elemRes, scoutsRes] = await Promise.all([
			api.get('/items/pb_seasons', { params: { sort: ['-id'], limit: -1 } }),
			api.get('/items/squads', { params: { fields: ['id', 'name'], sort: ['name'], limit: -1 } }),
			api.get('/items/elements', { params: { fields: ['id', 'name', 'squad'], sort: ['name'], limit: -1 } }),
			api.get('/items/scouts', {
				params: { fields: ['id', 'full_name', 'forest_name', 'element'], sort: ['full_name'], limit: -1 },
			}),
		]);
		seasons.value = seasonsRes.data?.data || [];
		squads.value = squadsRes.data?.data || [];
		elements.value = elemRes.data?.data || [];
		scouts.value = scoutsRes.data?.data || [];
		// Всегда открываем самый последний созданный сезон
		if (seasons.value.length > 0) {
			selectedSeasonId.value = seasons.value[0].id;
			await loadSeasonDetails();
		}
	} catch (err: any) {
		errorMessage.value = extractError(err);
	} finally {
		loading.value = false;
	}
}

async function loadSeasonDetails() {
	if (!selectedSeasonId.value) {
		meetings.value = [];
		scores.value = [];
		return;
	}
	try {
		const meetingsRes = await api.get('/items/pb_meetings', {
			params: {
				filter: { season: { _eq: selectedSeasonId.value } },
				sort: ['-date', '-id'],
				limit: -1,
			},
		});
		meetings.value = meetingsRes.data?.data || [];
		if (meetings.value.length === 0) {
			scores.value = [];
			return;
		}
		const meetingIds = meetings.value.map((m) => m.id);
		const scoresRes = await api.get('/items/pb_scores', {
			params: {
				filter: { meeting: { _in: meetingIds } },
				limit: -1,
			},
		});
		scores.value = scoresRes.data?.data || [];
	} catch (err: any) {
		errorMessage.value = extractError(err);
	}
}

watch(selectedSeasonId, () => {
	loadSeasonDetails();
});

onMounted(() => {
	loadInitialData();
});

function getRecord(scoutId: number, meetingId: number) {
	return scores.value.find((s) => s.scout === scoutId && s.meeting === meetingId);
}

function calcRowSum(rec: any) {
	if (!rec) return 0;
	return (
		(Number(rec.attendance) || 0) +
		(Number(rec.tests) || 0) +
		(Number(rec.squad_pts) || 0) -
		(Number(rec.penalties) || 0) +
		(Number(rec.bonus) || 0)
	);
}

function getScoutMeetingTotal(scoutId: number, meetingId: number) {
	return calcRowSum(getRecord(scoutId, meetingId));
}

function getScoutSeasonTotal(scoutId: number) {
	return scores.value
		.filter((s) => s.scout === scoutId)
		.reduce((sum, rec) => sum + calcRowSum(rec), 0);
}

function getSquadMeetingTotal(squadScouts: any[], meetingId: number) {
	return squadScouts.reduce((sum, sc) => sum + getScoutMeetingTotal(sc.id, meetingId), 0);
}

function getSquadSeasonTotal(squadScouts: any[]) {
	return squadScouts.reduce((sum, sc) => sum + getScoutSeasonTotal(sc.id), 0);
}

function getTroopMeetingTotal(troop: { elements: any[] }, meetingId: number) {
	return troop.elements.reduce((sum, el) => sum + getSquadMeetingTotal(el.scouts, meetingId), 0);
}

function getTroopSeasonTotal(troop: { elements: any[] }) {
	return troop.elements.reduce((sum, el) => sum + getSquadSeasonTotal(el.scouts), 0);
}

function openScoreModal(scout: any, meeting: any) {
	activeScout.value = scout;
	activeMeeting.value = meeting;
	const existing = getRecord(scout.id, meeting.id);
	form.value = {
		id: existing?.id || null,
		attendance: Number(existing?.attendance) || 0,
		tests: Number(existing?.tests) || 0,
		squad_pts: Number(existing?.squad_pts) || 0,
		penalties: Number(existing?.penalties) || 0,
		bonus: Number(existing?.bonus) || 0,
	};
	scoreModalOpen.value = true;
}

async function saveScore() {
	if (!activeScout.value || !activeMeeting.value) return;
	saving.value = true;
	errorMessage.value = null;
	try {
		const payload = {
			scout: activeScout.value.id,
			meeting: activeMeeting.value.id,
			attendance: Number(form.value.attendance) || 0,
			tests: Number(form.value.tests) || 0,
			squad_pts: Number(form.value.squad_pts) || 0,
			penalties: Number(form.value.penalties) || 0,
			bonus: Number(form.value.bonus) || 0,
		};
		if (form.value.id) {
			await api.patch(`/items/pb_scores/${form.value.id}`, payload);
		} else {
			await api.post('/items/pb_scores', payload);
		}
		await loadSeasonDetails();
		scoreModalOpen.value = false;
	} catch (err: any) {
		errorMessage.value = extractError(err);
	} finally {
		saving.value = false;
	}
}

async function createSeason() {
	if (!newSeasonName.value.trim()) return;
	saving.value = true;
	errorMessage.value = null;
	try {
		const res = await api.post('/items/pb_seasons', {
			name: newSeasonName.value.trim(),
		});
		newSeasonName.value = '';
		newSeasonModal.value = false;
		await loadInitialData();
		if (res.data?.data?.id) {
			selectedSeasonId.value = res.data.data.id;
		}
	} catch (err: any) {
		errorMessage.value = extractError(err);
	} finally {
		saving.value = false;
	}
}

async function createMeeting() {
	if (!selectedSeasonId.value || !newMeetingDate.value) return;
	saving.value = true;
	errorMessage.value = null;
	try {
		await api.post('/items/pb_meetings', {
			season: selectedSeasonId.value,
			date: newMeetingDate.value,
		});
		newMeetingModal.value = false;
		await loadSeasonDetails();
	} catch (err: any) {
		errorMessage.value = extractError(err);
	} finally {
		saving.value = false;
	}
}
</script>

<style scoped>
.toolbar-controls {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 12px;
	margin-bottom: 16px;
}
.toolbar-buttons {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
}
.season-select {
	min-width: 220px;
	width: 220px;
}
.calendar-wrapper {
	padding: 0 32px 32px;
}
.error-banner {
	padding: 12px 16px;
	margin-bottom: 16px;
	border-radius: 8px;
	background-color: var(--theme--danger-subdued, rgba(255, 68, 68, 0.15));
	color: var(--theme--danger, #ff5252);
	border: 1px solid var(--theme--danger, #ff5252);
}
.loader-box,
.empty-state {
	display: flex;
	justify-content: center;
	padding: 60px;
	color: var(--theme--foreground-subdued);
}
.table-scroll {
	overflow-x: auto;
	-webkit-overflow-scrolling: touch;
	border: 1px solid var(--theme--border-color);
	border-radius: 8px;
	background: var(--theme--background);
}
.pb-table {
	width: max-content;
	min-width: 100%;
	border-collapse: separate;
	border-spacing: 0;
	font-size: 13px;
}
.pb-table th,
.pb-table td {
	border-bottom: 1px solid var(--theme--border-color-subdued);
	border-right: 1px solid var(--theme--border-color-subdued);
	padding: 6px 8px;
}

/* Закреплённые ячейки: полностью непрозрачный фон, чтобы не просвечивали прокручиваемые колонки */
.sticky-col {
	position: sticky;
	background-color: var(--theme--background);
	z-index: 3;
}
.name-col {
	left: 0;
	min-width: 250px;
	max-width: 250px;
	overflow: hidden;
}
.total-col {
	left: 250px;
	min-width: 74px;
	text-align: center;
	font-weight: 700;
	border-right: 2px solid var(--theme--border-color) !important;
}

.meeting-group-header {
	text-align: center;
	font-weight: 700;
	background: var(--theme--background-subdued);
	border-right: 2px solid var(--theme--border-color) !important;
}
.sub-th {
	font-size: 11px;
	font-weight: 600;
	text-align: center;
	min-width: 58px;
	background: var(--theme--background-subdued);
}
.sub-th.sum-th {
	background: rgba(102, 68, 255, 0.08);
	color: var(--theme--primary);
}
.sub-th.bonus-th {
	border-right: 2px solid var(--theme--border-color) !important;
}

/* Строка отряда — непрозрачный фон, чтобы при скролле не просвечивали сборы */
.troop-row td {
	background-color: var(--theme--background-subdued);
	font-weight: 800;
	font-size: 13px;
	border-top: 2px solid var(--theme--border-color);
}
.troop-row .sticky-col {
	background-color: var(--theme--background-subdued);
	z-index: 4;
}
.troop-title {
	line-height: 1.35;
}
.troop-leader-sub {
	display: flex;
	align-items: center;
	gap: 4px;
	margin-top: 2px;
	font-size: 11px;
	font-weight: 600;
	color: #d97706;
}
.trophy-icon {
	color: #f59e0b;
	flex-shrink: 0;
}
.troop-total {
	font-size: 14px;
}
.troop-meeting-sum {
	text-align: left;
	padding-left: 12px !important;
	color: var(--theme--foreground-subdued);
	border-right: 2px solid var(--theme--border-color) !important;
}

/* Строка звена — непрозрачный фон */
.squad-row td {
	background-color: var(--theme--background-accent, #222634);
	font-weight: 700;
}
.squad-row .sticky-col {
	background-color: var(--theme--background-accent, #222634);
	z-index: 4;
}

/* Непрозрачный золотисто-коричневый фон для лидера (color-mix — плотный цвет, не просвечивает) */
.squad-row.is-leader-row td,
.squad-row.is-leader-row .sticky-col {
	background-color: color-mix(in srgb, #f59e0b 16%, var(--theme--background));
}

.squad-title {
	color: var(--theme--primary);
	padding-left: 14px !important;
}
.squad-title-wrap {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	width: 100%;
	overflow: hidden;
}
.squad-title-wrap > span:first-child {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.leader-pill {
	flex-shrink: 0;
	font-size: 10px;
	font-weight: 700;
	padding: 2px 6px;
	border-radius: 6px;
	background-color: #f59e0b;
	color: #ffffff;
	white-space: nowrap;
}
.squad-total {
	color: var(--theme--primary);
	font-size: 14px;
}
.squad-meeting-sum {
	text-align: left;
	padding-left: 12px !important;
	color: var(--theme--foreground-subdued);
	border-right: 2px solid var(--theme--border-color) !important;
}

/* Строки участников */
.scout-row .name-col {
	padding-left: 24px !important;
}
.scout-name {
	font-weight: 600;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.scout-sub {
	font-size: 11px;
	min-height: 15px;
	color: var(--theme--foreground-subdued);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.total-badge {
	display: inline-block;
	padding: 2px 10px;
	border-radius: 12px;
	background: var(--theme--primary-subdued);
	color: var(--theme--primary);
}
.cell-val {
	text-align: center;
	height: 40px;
	transition: background-color 0.1s ease;
}
.clickable {
	cursor: pointer;
}
.cell-val.is-week-hovered {
	background-color: var(--theme--primary-subdued) !important;
}
.sum-cell {
	font-weight: 700;
	background-color: rgba(102, 68, 255, 0.04);
}
.penalty-cell {
	color: var(--theme--danger, #e53935);
	font-weight: 600;
}
.bonus-cell {
	color: var(--theme--success, #2e7d32);
	font-weight: 600;
	border-right: 2px solid var(--theme--border-color) !important;
}
.modal-card {
	width: 100%;
	max-width: 460px;
}
.form-grid {
	display: flex;
	flex-direction: column;
	gap: 12px;
}
.form-row {
	display: grid;
	grid-template-columns: 1fr 110px;
	align-items: center;
	gap: 12px;
}

@media (max-width: 768px) {
	.calendar-wrapper {
		padding: 0 12px 24px;
	}
	.toolbar-controls {
		width: 100%;
		flex-direction: column;
		align-items: stretch;
	}
	.season-select {
		width: 100%;
		min-width: 100%;
	}
	.toolbar-buttons {
		display: grid;
		grid-template-columns: 1fr 1fr;
		width: 100%;
	}
	.name-col {
		min-width: 150px;
		max-width: 150px;
		font-size: 12px;
	}
	.squad-title {
		padding-left: 8px !important;
	}
	.squad-title-wrap {
		flex-wrap: wrap;
	}
	.scout-row .name-col {
		padding-left: 14px !important;
	}
	.total-col {
		position: static;
		min-width: 56px;
	}
	.form-row {
		grid-template-columns: 1fr 85px;
		font-size: 13px;
	}
}
</style>