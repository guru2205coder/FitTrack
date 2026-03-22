/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { collection, getDocs, addDoc } from 'firebase/firestore';
import { db, auth } from './firebase';

const initialPlans = [
  {
    day: 'Chest & Triceps',
    exercises: [
      { name: 'Bench Press', sets: 4, reps: '8-12', videoUrl: 'https://www.youtube.com/watch?v=rT7DgCr-3pg' },
      { name: 'Incline Dumbbell Press', sets: 3, reps: '10-12', videoUrl: 'https://www.youtube.com/watch?v=8iPEnn-ltC8' },
      { name: 'Chest Flys', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=eGjt4lk6g34' },
      { name: 'Tricep Pushdowns', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=2-LAMcpzHLU' },
      { name: 'Overhead Tricep Extension', sets: 3, reps: '10-12', videoUrl: 'https://www.youtube.com/watch?v=-Vyt2QdsR7E' }
    ]
  },
  {
    day: 'Back & Biceps',
    exercises: [
      { name: 'Deadlifts', sets: 3, reps: '5-8', videoUrl: 'https://www.youtube.com/watch?v=op9kVnSso6Q' },
      { name: 'Lat Pulldowns', sets: 4, reps: '10-12', videoUrl: 'https://www.youtube.com/watch?v=CAwf7n6Luuc' },
      { name: 'Seated Cable Rows', sets: 3, reps: '10-12', videoUrl: 'https://www.youtube.com/watch?v=GZbfZ033f74' },
      { name: 'Barbell Curls', sets: 3, reps: '10-12', videoUrl: 'https://www.youtube.com/watch?v=kwG2ipFRgfo' },
      { name: 'Hammer Curls', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=zC3nLlEvin4' }
    ]
  },
  {
    day: 'Legs Day',
    exercises: [
      { name: 'Squats', sets: 4, reps: '8-10', videoUrl: 'https://www.youtube.com/watch?v=MVMnk0HiTMg' },
      { name: 'Leg Press', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=IZxyjW7MPJQ' },
      { name: 'Leg Extensions', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=YyvSfVjQZgc' },
      { name: 'Hamstring Curls', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=F488k67BTNo' },
      { name: 'Calf Raises', sets: 4, reps: '15-20', videoUrl: 'https://www.youtube.com/watch?v=-M4-G8p8fmc' }
    ]
  },
  {
    day: 'Shoulders & Abs',
    exercises: [
      { name: 'Overhead Press', sets: 4, reps: '8-10', videoUrl: 'https://www.youtube.com/watch?v=2yjwxtZ45_o' },
      { name: 'Lateral Raises', sets: 4, reps: '15-20', videoUrl: 'https://www.youtube.com/watch?v=3VcKaXpzqRo' },
      { name: 'Front Raises', sets: 3, reps: '12-15', videoUrl: 'https://www.youtube.com/watch?v=-t7fuZ0KhDA' },
      { name: 'Plank', sets: 3, reps: '60s', videoUrl: 'https://www.youtube.com/watch?v=pSHjTRCQxIw' },
      { name: 'Hanging Leg Raises', sets: 3, reps: '15-20', videoUrl: 'https://www.youtube.com/watch?v=hdng3nmjpbk' }
    ]
  }
];

export async function seedWorkoutPlans() {
  try {
    const plansSnap = await getDocs(collection(db, 'workoutPlans'));
    if (plansSnap.empty) {
      if (auth.currentUser?.email === 'gururajkaki378@gmail.com') {
        console.log('Admin detected, seeding workout plans...');
        for (const plan of initialPlans) {
          await addDoc(collection(db, 'workoutPlans'), plan);
        }
        console.log('Seeding complete!');
      } else {
        console.log('Workout plans collection is empty. Waiting for admin to seed.');
      }
    }
  } catch (error) {
    console.error('Error seeding workout plans:', error);
  }
}
