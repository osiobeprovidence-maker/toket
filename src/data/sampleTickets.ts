import { Ticket, UserProfile } from '../types/ticket';
import { offsetDaysFromToday } from '../utils/dateUtils';

export const DEFAULT_USER_PROFILE: UserProfile = {
  id: 'demo-amara',
  name: 'Amara Okafor',
  email: 'amara.okafor@example.com',
  avatarUrl: '/src/assets/images/profile_avatar_user_1797503799438.jpg',
  isDemoAccount: true,
};

export function createSampleTickets(): Ticket[] {
  const now = Date.now();
  const currentYear = new Date().getFullYear();

  return [
    {
      id: 'sample-afrobeats-live',
      eventName: 'Afrobeats Live',
      eventDate: offsetDaysFromToday(14),
      eventTime: '20:00',
      venue: 'Eko Convention Centre',
      city: 'Lagos',
      ticketType: 'VIP Access',
      ticketHolder: 'Amara Okafor',
      bookingReference: 'ENT-ABL-8492',
      coverImageUrl: '/src/assets/images/event_afrobeats_live_1797503800488.jpg',
      attended: false,
      createdAt: new Date(now - 1000 * 60 * 60 * 6).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 6).toISOString(),
      isSample: true,
    },
    {
      id: 'sample-lagos-music-festival',
      eventName: 'Lagos Music Festival',
      eventDate: offsetDaysFromToday(36),
      eventTime: '16:30',
      venue: 'Landmark Beachfront',
      city: 'Lagos',
      ticketType: 'General Admission',
      ticketHolder: 'Amara Okafor',
      bookingReference: 'ENT-LMF-3019',
      coverImageUrl: '/src/assets/images/event_lagos_festival_1797503800768.jpg',
      attended: false,
      createdAt: new Date(now - 1000 * 60 * 60 * 30).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 30).toISOString(),
      isSample: true,
    },
    {
      id: 'sample-the-culture-party',
      eventName: 'The Culture Party',
      eventDate: offsetDaysFromToday(-68),
      eventTime: '19:00',
      venue: 'Skyline Terrace',
      city: 'Lagos',
      ticketType: 'Early Bird',
      ticketHolder: 'Amara Okafor',
      bookingReference: 'ENT-TCP-1904',
      coverImageUrl: '/src/assets/images/event_culture_party_1797503800217.jpg',
      attended: false,
      createdAt: new Date(now - 1000 * 60 * 60 * 24 * 70).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 24 * 70).toISOString(),
      isSample: true,
    },
    {
      id: 'sample-december-experience',
      eventName: 'December Experience',
      eventDate: `${currentYear - 1}-12-22`,
      eventTime: '21:30',
      venue: 'Warehouse Nine',
      city: 'Victoria Island',
      ticketType: 'Standard Entry',
      ticketHolder: 'Amara Okafor',
      bookingReference: 'ENT-DEC-5521',
      coverImageUrl: '/src/assets/images/event_december_experience_1797503799710.jpg',
      attended: false,
      createdAt: new Date(now - 1000 * 60 * 60 * 24 * 360).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 24 * 360).toISOString(),
      isSample: true,
    },
  ];
}
