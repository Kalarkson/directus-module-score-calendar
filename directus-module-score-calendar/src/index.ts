import { defineModule } from '@directus/extensions-sdk';
import ModuleComponent from './module.vue';

export default defineModule({
	id: 'score-calendar',
	name: 'Табель баллов',
	icon: 'event_available',
	routes: [
		{
			path: '',
			component: ModuleComponent,
		},
	],
});
