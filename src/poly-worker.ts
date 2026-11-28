import * as tf from '@tensorflow/tfjs';
import {polyphony} from './polyphony.ts';
self.onmessage=async (message:MessageEvent<{samples:Float32Array}>)=>{
  let model:tf.GraphModel|undefined;
  try {
    self.postMessage({stage:'Đang tải mô hình Basic Pitch…'});
    await tf.setBackend('cpu');
    model=await tf.loadGraphModel(new URL('/model/model.json',self.location.origin).href);
    const result=await polyphony(message.data.samples,model,progress=>self.postMessage({progress}));
    self.postMessage(result);
  }catch(error){
    self.postMessage({error:error instanceof Error?error.message:'Không chạy được Basic Pitch trên thiết bị này. Thử chế độ đơn âm nhẹ.'});
  }finally{model?.dispose();}
};
