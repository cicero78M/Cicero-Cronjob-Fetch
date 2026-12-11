import {jest,test,expect} from '@jest/globals';
const query=jest.fn();jest.unstable_mockModule('../src/repository/db.js',()=>({query,withTransaction:jest.fn()}));
const {getAttendanceUsernamesByShortcode,getLikesByShortcode}=await import('../src/model/instaLikeModel.js');
test('attendance reader normalizes/deduplicates combined evidence but raw likes stays separate',async()=>{
 query.mockResolvedValueOnce({rows:[{likes:['@ALICE','alice','BOB',{username:'@CAROL'}]}]});
 expect(await getAttendanceUsernamesByShortcode('post')).toEqual(['alice','bob','carol']);expect(query.mock.calls[0][0]).toContain('insta_attendance');
 query.mockResolvedValueOnce({rows:[{likes:['only_like']}]});expect(await getLikesByShortcode('post')).toEqual(['only_like']);expect(query.mock.calls[1][0]).toContain('FROM insta_like ');
});
