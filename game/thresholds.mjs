// Ground sprite registration. x/y is the sill in projected pixels, face is
// the direction towards the pavement. A few gable doors are adaptations:
// the front steps are hidden behind the next roof at this fixed angle.
export const cottages=[[1146,839,-1],[1134,873,-1],[1125,916,-1],[1120,969,-1]];
export const postCottages=[[983,1070,1],[967,1122,1],[963,1168,1]];
// The middle cottage has a parked Shuttle. Take the verge round the nose
// of it, then meet the path to the box and the pub above the front garden.
const besideDrive=[[996,1128],[1006,1125],[1012,1118],[1013,1104],[1009,1094],[1002,1089]];
export const cottagePaths=[
  [[996,1076]],
  [[982,1129],...besideDrive],
  [[981,1170],[991,1156],...besideDrive]
];
export const farmDoor=[1153,434,1];   // Elms Farm, west wing end
export const yardDoor=[792,623,1];   // Boardsides
export const driveDoor=[1161,971,1]; // brick cottage, facing the hardstanding
export const entrances=[...cottages,...postCottages,farmDoor,yardDoor,driveDoor];
export function doorHeight(door){
  if(door===yardDoor)return 8;
  if(door===farmDoor||door===postCottages[2])return 10;
  return door===driveDoor||door===cottages[3]?11:12;
}
