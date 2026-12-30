// Boston West has its own west-facing lobby, separate from the clubhouse.
// The guest drive and footway follow the hotel aerial photograph and park plan.
// https://awrweb.azureedge.net/assets-app-service/media/filer_public/03/e8/03e82f67-a9dd-49a2-a2ef-c4a5a796f13f/apt-park-map-2026.pdf
export const hotelDoor={
  at:[-288,-638],inside:[-276,-638],sign:1,
  path:[[-303,-638],[-303,-561],[-292,-551]]
};
// Residents and visitors share the west verge round the corner of the
// building and follow the lawn path through the footgate to Langrick Road.
export const fromHotel=[hotelDoor.inside,hotelDoor.at,...hotelDoor.path,[-222,-551],[-152,-516]];
