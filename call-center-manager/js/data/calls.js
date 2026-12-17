export function seedData(state) {
  state.calls = [
    { id: 1, name: 'Sophie Martin', phone: '+33 6 12 34 56 78', status: 'waiting', duration: '00:00', avatar: 'SM', color: '#780886' },
    { id: 2, name: 'Thomas Dubois', phone: '+33 6 98 76 54 32', status: 'active', duration: '03:45', avatar: 'TD', color: '#00d4aa' },
    { id: 3, name: 'Camille Laurent', phone: '+33 6 11 22 33 44', status: 'waiting', duration: '00:00', avatar: 'CL', color: '#823E08' },
    { id: 4, name: 'Lucas Moreau', phone: '+33 6 55 66 77 88', status: 'ended', duration: '02:12', avatar: 'LM', color: '#ffa502' },
    { id: 5, name: 'Emma Petit', phone: '+33 6 44 55 66 77', status: 'missed', duration: '00:00', avatar: 'EP', color: '#ff4757' }
  ];
  return state;
}