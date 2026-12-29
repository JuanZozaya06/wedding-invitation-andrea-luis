// Datos ficticios exclusivos para pruebas unitarias.
import { Invitation } from '../features/invitation/models/invitation.model';
export function createDemoInvitation(token: string): Invitation {
  return {
    token,
    displayName: 'Invitado de prueba',
    guestCount: 2,
    openedInvitation: false,
    openedAt: null,
    lastOpenedAt: null,
    openCount: 0,
    hasChildren: false,
    hasAbroadGuests: false,
    notes: '',
    message: '',
    song: '',
    rsvpStatus: 'pending',
    respondedAt: null,
    responseEditCount: 0,
    updatedAt: null,
    guests: [
      {
        id: 'guest-test-1',
        name: 'Invitado de prueba',
        gender: 'female',
        role: 'primary',
        attending: true,
        isChild: false,
        isAbroad: false,
      },
      {
        id: 'guest-acompanante',
        name: 'Acompañante',
        gender: null,
        role: 'guest',
        attending: false,
        isChild: false,
        isAbroad: false,
      },
    ],
  };
}
